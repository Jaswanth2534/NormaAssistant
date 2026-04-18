import interactionRepository from '../repositories/interactionRepository.js';
import providerService from './providerService.js';
import userRepository from '../repositories/userRepository.js';

/**
 * Interaction Sync Strategy (Pattern: Strategy)
 */
class SyncStrategy {
  async sync(userId, contact, limit) { throw new Error('Not implemented'); }
}

class GoogleSyncStrategy extends SyncStrategy {
  async sync(supabaseId, contact, limit) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    const interactions = await providerService.getGoogleInteractions(supabaseId, contact.email, limit);
    const results = [];
    for (const inter of interactions) {
      results.push(await interactionRepository.upsert({
        ...inter,
        user_id: user.id,
        contact_id: contact.id
      }));
    }
    return results;
  }
}

class OutlookSyncStrategy extends SyncStrategy {
  async sync(supabaseId, contact, limit) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    const interactions = await providerService.getOutlookInteractions(supabaseId, contact.email, limit);
    const results = [];
    for (const inter of interactions) {
      results.push(await interactionRepository.upsert({
        ...inter,
        user_id: user.id,
        contact_id: contact.id
      }));
    }
    return results;
  }
}

class ManualSyncStrategy extends SyncStrategy {
  async sync(userId, contact) { return []; /* Nothing to sync for manual contacts */ }
}

/**
 * Interaction Sync Factory (Pattern: Factory)
 */
class SyncStrategyFactory {
  getStrategy(provider) {
    switch (provider) {
      case 'google': return new GoogleSyncStrategy();
      case 'azure':
      case 'microsoft':
      case 'outlook':
        return new OutlookSyncStrategy();
      default: return new ManualSyncStrategy();
    }
  }
}

/**
 * Sync Command (Pattern: Command)
 */
class SyncCommand {
  constructor(strategy, supabaseId, contact, limit) {
    this.strategy = strategy;
    this.supabaseId = supabaseId;
    this.contact = contact;
    this.limit = limit;
  }

  async execute() {
    return await this.strategy.sync(this.supabaseId, this.contact, this.limit);
  }
}

/**
 * Interaction Processor (Pattern: Chain of Responsibility)
 */
class InteractionFilter {
  setNext(filter) {
    this.next = filter;
    return filter;
  }
  async process(interactions) {
    if (this.next) return await this.next.process(interactions);
    return interactions;
  }
}

class DeduplicateFilter extends InteractionFilter {
  async process(interactions) {
    const seen = new Set();
    const unique = interactions.filter(i => {
      const type = i.type || i.interaction_type; // Handle both DB and JS format
      const key = i.external_id || `${type}_${i.content?.substring(0, 20)}_${i.date}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return super.process(unique);
  }
}

class ThreadingFilter extends InteractionFilter {
  async process(interactions) {
    const threads = new Map();
    const result = [];

    for (const item of interactions) {
      // Group by thread_id (synced) or combine similar manual entries
      // Normalize subject: strip "Re:", "Fwd:", "Reply:", etc.
      const normalizedSubject = (item.subject || '')
        .replace(/^(re|fwd|reply|aw|wg):/i, '')
        .trim();

      const threadKey = item.thread_id || `manual_${normalizedSubject}_${item.type}`;

      if (!threads.has(threadKey)) {
        threads.set(threadKey, {
          ...item,
          subject: normalizedSubject || item.subject,
          messages: [item],
          latest_date: item.date
        });
      } else {
        const thread = threads.get(threadKey);
        thread.messages.push(item);
        // Sort individual messages in thread oldest-to-newest
        thread.messages.sort((a, b) => new Date(a.date) - new Date(b.date));
        
        // Main thread entry reflects latest activity
        if (new Date(item.date) > new Date(thread.latest_date)) {
          thread.latest_date = item.date;
          thread.date = item.date; // For timeline sorting
          thread.content = item.content; // Use latest snippet for preview
        }
      }
    }

    const threaded = Array.from(threads.values());
    return super.process(threaded);
  }
}

class SanitizeFilter extends InteractionFilter {
  async process(interactions) {
    const decodeEntities = (html) => {
      if (!html) return '';
      return html
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, ' ');
    };

    const stripBoilerplate = (text) => {
      if (!text) return '';
      // Remove "From: ... Sent: ... To: ..." blocks often found in email replies
      return text
        .split(/(From: |________________________________|On .* wrote:)/i)[0]
        .trim();
    };

    const sanitized = interactions.map(item => {
      const processMessage = (msg) => {
        let content = msg.content || '';
        content = content.replace(/<[^>]*>?/gm, ''); // Strip tags
        content = decodeEntities(content);
        content = stripBoilerplate(content);
        return { ...msg, content };
      };

      if (item.messages) {
        return {
          ...item,
          messages: item.messages.map(processMessage),
          content: processMessage(item).content // Update main preview
        };
      }
      return processMessage(item);
    });

    return super.process(sanitized);
  }
}

import contactRepository from '../repositories/contactRepository.js';

class InteractionService {
  constructor() {
    this.factory = new SyncStrategyFactory();
    this.observers = []; // Pattern: Observer
    
    // Setup Chain of Responsibility
    // Threading first to group, then sanitize the results
    this.processingChain = new ThreadingFilter();
    this.processingChain.setNext(new SanitizeFilter());
    this.processingChain.next.setNext(new DeduplicateFilter());
  }

  addObserver(observer) { this.observers.push(observer); }

  async getInteractions(supabaseId, contact, forceSync = false) {
    if (forceSync && contact.email) {
      // 1. Check existing count to determine sync depth
      const existing = await interactionRepository.findByContactId(contact.id);
      const limit = existing.length === 0 ? 50 : 20;
      
      const provider = await this._detectProvider(supabaseId, contact);
      
      if (provider === 'both') {
        console.log(`[Sync] Performing DUAL sync (50/20) for ${contact.email}`);
        await (new SyncCommand(this.factory.getStrategy('google'), supabaseId, contact, limit)).execute();
        await (new SyncCommand(this.factory.getStrategy('microsoft'), supabaseId, contact, limit)).execute();
      } else {
        console.log(`[Sync] Performing ${existing.length === 0 ? 'Initial (50)' : 'Recurring (20)'} sync for ${contact.email} via ${provider}`);
        const strategy = this.factory.getStrategy(provider);
        const command = new SyncCommand(strategy, supabaseId, contact, limit);
        await command.execute();
      }
    }
    
    const rawInteractions = await interactionRepository.findByContactId(contact.id);
    // Apply Chain of Responsibility
    return await this.processingChain.process(rawInteractions);
  }

  async addManualInteraction(interaction) {
    const user = await userRepository.findBySupabaseId(interaction.user_id);
    if (!user) throw new Error('User not found');
    
    return await interactionRepository.create({
      ...interaction,
      user_id: user.id
    });
  }

  async getRelationshipHealth(userId) {
    const contacts = await contactRepository.findByUserId(userId);
    const healthStats = [];

    for (const contact of contacts) {
      const latest = await interactionRepository.findLatestByContactId(contact.id);
      const lastInteractionDate = latest ? new Date(latest.date) : null;
      const daysSince = lastInteractionDate 
        ? Math.floor((new Date() - lastInteractionDate) / (1000 * 60 * 60 * 24))
        : null;

      healthStats.push({
        contact_id: contact.id,
        contact_name: contact.name,
        last_interaction: lastInteractionDate,
        days_since: daysSince,
        status: daysSince === null ? 'new' : daysSince > 14 ? 'stale' : 'healthy'
      });
    }

    return healthStats;
  }

  async _detectProvider(supabaseId, contact) {
    if (contact.source !== 'manual') return contact.source;

    // Manual contacts: check linked identities
    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user) return 'manual';

    const hasGoogle = !!user.google_token;
    const hasOutlook = !!user.outlook_token;

    // Explicit domain hints
    const email = (contact.email || '').toLowerCase();
    const isGmail = email.endsWith('@gmail.com');
    const isOutlook = email.includes('outlook.') || email.includes('hotmail.') || 
                     email.includes('live.') || email.includes('msn.') || 
                     email.includes('microsoft.');

    if (hasGoogle && hasOutlook) {
      // If we have both, and it's a known domain, we can prioritize.
      // But for thoroughness, 'both' is safest for manual entries.
      return 'both'; 
    }
    
    if (hasGoogle && (isGmail || !hasOutlook)) return 'google';
    if (hasOutlook && (isOutlook || !hasGoogle)) return 'azure';
    
    return 'manual';
  }
}

export default new InteractionService();
