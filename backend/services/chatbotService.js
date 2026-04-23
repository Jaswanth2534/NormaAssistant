import userRepository from '../repositories/userRepository.js';
import chatSearchRepository from '../repositories/chatSearchRepository.js';
import aiService from './aiService.js';

class RetrievalStrategy {
  async search() {
    throw new Error('Not implemented');
  }
}

class VectorRetrievalStrategy extends RetrievalStrategy {
  async search(payload) {
    return await chatSearchRepository.searchByVector(payload);
  }
}

class KeywordRetrievalStrategy extends RetrievalStrategy {
  async search({ userId, query, limit, filters }) {
    return await chatSearchRepository.searchByKeyword({ userId, query, limit, filters });
  }
}

class RetrievalStrategyFactory {
  getStrategy(mode) {
    switch (mode) {
      case 'keyword':
        return new KeywordRetrievalStrategy();
      case 'vector':
      default:
        return new VectorRetrievalStrategy();
    }
  }
}

class ChatbotService {
  constructor() {
    this.factory = new RetrievalStrategyFactory();
  }

  _summaryText(interaction) {
    const summary = interaction?.ai_metadata?.summary;
    if (summary && String(summary).trim().length > 0) return String(summary).trim();
    const subject = interaction?.subject || '';
    const content = interaction?.content || '';
    return `${subject} ${content}`.trim().slice(0, 1500);
  }

  async _backfillMissingEmbeddings(userId) {
    const pending = await chatSearchRepository.findMissingEmbeddingsByUserId(userId, 40);
    if (!pending.length) return 0;

    let updated = 0;
    for (const interaction of pending) {
      try {
        const text = this._summaryText(interaction);
        if (!text) continue;
        const embedding = await aiService.createSearchEmbedding(text);
        if (!embedding || !embedding.length) continue;
        await chatSearchRepository.updateEmbedding(interaction.id, embedding);
        updated += 1;
      } catch (error) {
        console.warn(`[Chatbot] embedding backfill failed for ${interaction.id}:`, error.message);
      }
    }
    return updated;
  }

  _normalizeResult(row) {
    return {
      id: row.id,
      contact_id: row.contact_id,
      contact_name: row.contact_name,
      type: row.type,
      subject: row.subject,
      content: row.content,
      summary: row.ai_metadata?.summary || null,
      tags: row.tags || row.ai_metadata?.tags || [],
      date: row.date,
      similarity: row.similarity,
    };
  }

  async query({ supabaseUserId, query, filters = {} }) {
    if (!query || query.trim().length < 3) {
      throw new Error('Please enter at least 3 characters for search.');
    }

    const user = await userRepository.findBySupabaseId(supabaseUserId);
    if (!user) throw new Error('User not found');

    await this._backfillMissingEmbeddings(user.id);

    const safeFilters = {
      interactionType: filters.interactionType || null,
      tags: Array.isArray(filters.tags) ? filters.tags.filter(Boolean).slice(0, 5) : [],
      dateFrom: filters.dateFrom || null,
      dateTo: filters.dateTo || null,
      contactName: filters.contactName || null,
    };

    let rows = [];
    let retrievalMode = 'vector';

    try {
      const queryVector = await aiService.createSearchEmbedding(query);
      const strategy = this.factory.getStrategy('vector');
      rows = await strategy.search({
        userId: user.id,
        queryVector,
        query,
        filters: safeFilters,
        limit: 8,
      });
    } catch (error) {
      console.warn('[Chatbot] Vector retrieval failed, falling back to keyword:', error.message);
      retrievalMode = 'keyword';
      const strategy = this.factory.getStrategy('keyword');
      rows = await strategy.search({
        userId: user.id,
        query,
        filters: safeFilters,
        limit: 8,
      });
    }

    const normalized = rows.map(r => this._normalizeResult(r));
    const answer = await aiService.answerSearchQuestion({
      question: query,
      results: normalized,
    });

    return {
      answer,
      results: normalized,
      filtersApplied: safeFilters,
      retrievalMode,
    };
  }
}

export default new ChatbotService();
