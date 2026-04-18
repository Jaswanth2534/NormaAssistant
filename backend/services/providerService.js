import userRepository from '../repositories/userRepository.js';
import tokenService from './tokenService.js';

/**
 * ProviderService (Pattern: Proxy / Decorator)
 * Acts as a transparent proxy for external provider APIs.
 * Automatically handles token expiration and rotation using the stored refresh tokens.
 */
class ProviderService {
  /**
   * Fetches Google contacts, automatically refreshing if unauthorized.
   */
  async getGoogleContacts(supabaseId) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user) {
      throw new Error(`User not found in local DB: ${supabaseId}`);
    }
    
    if (!user.google_token) {
      console.warn(`[Google] User ${supabaseId} has no access token saved.`);
      throw new Error('Google account not linked');
    }

    try {
      console.log(`[Google] Attempting fetch for ${user.email}...`);
      return await this._fetchGoogleAPI(user.google_token);
    } catch (error) {
      console.error(`[Google] Initial fetch failed (Status ${error.status}):`, error.message);
      
      if (error.status === 401) {
        if (user.google_refresh_token) {
          console.log('[Google] Refresh token found. Attempting background rotation...');
          try {
            const { accessToken, refreshToken: newRefreshToken } = await tokenService.refreshGoogleToken(user.google_refresh_token);
            const updates = { google_token: accessToken };
            if (newRefreshToken) updates.google_refresh_token = newRefreshToken;
            
            await userRepository.updateTokens(supabaseId, updates);
            console.log(`[Google] Token rotated successfully${newRefreshToken ? ' (including refresh_token)' : ''}. Retrying fetch...`);
            return await this._fetchGoogleAPI(accessToken);
          } catch (refreshError) {
            console.error('[Google] Automatic refresh failed:', refreshError.message);
            throw refreshError;
          }
        } else {
          console.warn('[Google] No refresh token available in DB. Auto-refresh impossible.');
          throw new Error('Permanent session not established. Please re-link your Google account in Settings once more.');
        }
      }
      throw error;
    }
  }

  /**
   * Fetches Outlook contacts, automatically refreshing if unauthorized.
   */
  async getOutlookContacts(supabaseId) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user || !user.outlook_token) {
      throw new Error('Outlook account not linked');
    }

    try {
      console.log(`[Outlook] Attempting fetch for ${user.email}...`);
      return await this._fetchOutlookAPI(user.outlook_token);
    } catch (error) {
      console.error(`[Outlook] Initial fetch failed (Status ${error.status}):`, error.message);
      
      if (error.status === 401) {
        if (user.outlook_refresh_token) {
          console.log('[Outlook] Refresh token found. Attempting background rotation...');
          try {
            const { accessToken, refreshToken: newRefreshToken } = await tokenService.refreshOutlookToken(user.outlook_refresh_token);
            const updates = { outlook_token: accessToken };
            if (newRefreshToken) updates.outlook_refresh_token = newRefreshToken;

            await userRepository.updateTokens(supabaseId, updates);
            console.log(`[Outlook] Token rotated successfully${newRefreshToken ? ' (including refresh_token)' : ''}. Retrying fetch...`);
            return await this._fetchOutlookAPI(accessToken);
          } catch (refreshError) {
            console.error('[Outlook] Automatic refresh failed:', refreshError.message);
            throw refreshError;
          }
        } else {
          console.warn('[Outlook] No refresh token available in DB. Auto-refresh impossible.');
          throw new Error('Permanent session not established. Please re-link your Outlook account in Settings once more.');
        }
      }
      throw error;
    }
  }

  /**
   * Fetches Google interactions (Emails & Calendar) for a specific contact.
   * Pattern: Adapter
   */
  async getGoogleInteractions(supabaseId, contactEmail, limit = 20) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user || !user.google_token) throw new Error('Google account not linked');

    const token = await this._ensureGoogleToken(user);
    console.log(`[Google Sync] Token verified. Starting Email fetch for ${contactEmail}...`);
    
    // 1. Fetch Emails
    const emailRes = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages?q="${contactEmail}"&maxResults=${limit}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const emailJson = await emailRes.json();
    const { messages = [] } = emailJson;
    
    console.log(`[Google Sync] Found ${messages.length} messages for ${contactEmail}`);
    if (emailJson.error) {
      console.error(`[Google Sync Error] ${JSON.stringify(emailJson.error)}`);
    }
    
    const emailInteractions = await Promise.all(messages.map(async (msg) => {
      const details = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await details.json();
      
      // Extract Subject from headers
      const subject = data.payload.headers.find(h => h.name === 'Subject')?.value || '(No Subject)';
      
      // Extract full body using helper
      const fullBody = this._extractGmailBody(data.payload);
      const date = new Date(parseInt(data.internalDate)).toISOString();
      
      return {
        external_id: `google_mail_${data.id}`,
        interaction_type: 'email',
        thread_id: data.threadId,
        subject: subject,
        content: fullBody || data.snippet,
        date: date
      };
    }));

    // 2. Fetch Calendar Events
    const calendarRes = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events?q=${contactEmail}&maxResults=${limit}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    const calendarJson = await calendarRes.json();
    const { items = [] } = calendarJson;
    
    console.log(`[Google Sync] Found ${items.length} calendar events for ${contactEmail}`);
    if (calendarJson.error) {
      console.error(`[Google Sync Calendar Error] ${JSON.stringify(calendarJson.error)}`);
    }
    
    const calendarInteractions = items.map(event => ({
      external_id: `google_cal_${event.id}`,
      interaction_type: 'meeting',
      subject: event.summary || 'Meeting',
      content: event.description || 'No description provided.',
      date: event.start?.dateTime || event.start?.date || new Date().toISOString()
    }));

    return [...emailInteractions, ...calendarInteractions];
  }

  /**
   * Fetches Outlook interactions (Emails & Calendar) for a specific contact.
   * Pattern: Adapter
   */
  async getOutlookInteractions(supabaseId, contactEmail, limit = 20) {
    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user || !user.outlook_token) throw new Error('Outlook account not linked');

    const token = await this._ensureOutlookToken(user);
    // NOTE: Do NOT encode the email for OData $filter values — @ must stay as-is
    const filterEmail = contactEmail;

    // 1. Fetch Emails — use $search which is fully supported and searches From+To+Cc+Subject+Body
    let emails = [];
    try {
      const searchRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/messages?$search="${contactEmail}"&$top=${limit}&$select=id,subject,body,bodyPreview,receivedDateTime,from,toRecipients,internetMessageId,conversationId`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      const searchData = await searchRes.json();
      if (searchData.error) {
        console.error('[Outlook Email Search Error]', JSON.stringify(searchData.error));
      } else {
        const raw = searchData.value || [];
        console.log(`[Outlook Sync] Found ${raw.length} raw results for ${contactEmail}`);
        
        // Deduplicate by internetMessageId (RFC standard message ID, same across folders)
        // This prevents the same email appearing from Sent + Inbox in the same search
        const byMsgId = new Map();
        for (const msg of raw) {
          const key = msg.internetMessageId || msg.id;
          if (!byMsgId.has(key)) byMsgId.set(key, msg);
        }
        const unique = Array.from(byMsgId.values())
          .sort((a, b) => new Date(b.receivedDateTime) - new Date(a.receivedDateTime));
        
        console.log(`[Outlook Sync] ${unique.length} unique emails after dedup for ${contactEmail}`);
        emails = unique.map(msg => ({
          // Use internetMessageId as stable external_id across all folders
          external_id: `outlook_mail_${(msg.internetMessageId || msg.id).replace(/[<>]/g, '')}`,
          interaction_type: 'email',
          thread_id: msg.conversationId,
          subject: msg.subject || '(No Subject)',
          content: msg.body?.content || msg.bodyPreview,
          date: msg.receivedDateTime
        }));
      }
    } catch (e) {
      console.error('[Outlook Email Sync Error]', e.message);
    }

    // 2. Fetch Calendar Events — get recent events & filter by attendee in-memory
    // (Graph API does not support 'contains' or complex attendee filters on /events)
    let events = [];
    try {
      const now = new Date();
      const past = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000); // 1 year back
      const future = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // 3 months ahead
      const calRes = await fetch(
        `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${past.toISOString()}&endDateTime=${future.toISOString()}&$top=50&$orderby=start/dateTime desc&$select=id,subject,body,start,attendees`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      const calData = await calRes.json();
      if (calData.error) {
        console.error(`[Outlook Sync Calendar Error] ${JSON.stringify(calData.error)}`);
      }
      const emailLower = contactEmail.toLowerCase();
      const relevantEvents = (calData.value || []).filter(event =>
        event.attendees?.some(a => a.emailAddress?.address?.toLowerCase() === emailLower) ||
        event.subject?.toLowerCase().includes(emailLower)
      );
      console.log(`[Outlook Sync] Found ${relevantEvents.length} relevant calendar events for ${contactEmail} (out of ${calData.value?.length || 0} fetched)`);
      events = relevantEvents.map(event => ({
        external_id: `outlook_cal_${event.id}`,
        interaction_type: 'meeting',
        subject: event.subject || 'Meeting',
        content: event.body?.content || 'No description provided.',
        date: event.start?.dateTime || new Date().toISOString()
      }));
    } catch (e) {
      console.error('[Outlook Calendar Sync Error]', e.message);
    }

    return [...emails, ...events];
  }

  // --- Private Helper Methods ---

  async _ensureGoogleToken(user) {
    try {
      await this._fetchGoogleAPI(user.google_token); // Probe
      return user.google_token;
    } catch (error) {
      if (error.status === 401 && user.google_refresh_token) {
        const { accessToken } = await tokenService.refreshGoogleToken(user.google_refresh_token);
        await userRepository.updateTokens(user.supabase_id, { google_token: accessToken });
        return accessToken;
      }
      throw error;
    }
  }

  async _ensureOutlookToken(user) {
    try {
      await this._fetchOutlookAPI(user.outlook_token); // Probe
      return user.outlook_token;
    } catch (error) {
      if (error.status === 401 && user.outlook_refresh_token) {
        const { accessToken } = await tokenService.refreshOutlookToken(user.outlook_refresh_token);
        await userRepository.updateTokens(user.supabase_id, { outlook_token: accessToken });
        return accessToken;
      }
      throw error;
    }
  }

  async _fetchGoogleAPI(token) {
    const response = await fetch('https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses', {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    
    if (!response.ok) {
      const err = new Error(`Google API error: ${response.status}`);
      err.status = response.status;
      throw err;
    }
    
    const data = await response.json();
    return (data.connections || []).map(person => ({
      id: person.resourceName,
      name: person.names?.[0]?.displayName || 'Unknown Name',
      email: person.emailAddresses?.[0]?.value || null,
      provider: 'google'
    }));
  }

  async _fetchOutlookAPI(token) {
    const response = await fetch('https://graph.microsoft.com/v1.0/me/contacts', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    if (!response.ok) {
      const err = new Error(`Azure API error: ${response.status}`);
      err.status = response.status;
      throw err;
    }

    const data = await response.json();
    return (data.value || []).map(contact => ({
      id: contact.id,
      name: contact.displayName || 'Unknown Name',
      email: contact.emailAddresses?.[0]?.address || null,
      provider: 'azure'
    }));
  }

  _extractGmailBody(payload) {
    if (!payload) return '';
    
    // If simple body
    if (payload.body?.data) {
      return Buffer.from(payload.body.data, 'base64').toString('utf-8');
    }

    // If multipart
    if (payload.parts) {
      // Prefer text/plain, then text/html
      const textPart = payload.parts.find(p => p.mimeType === 'text/plain') || 
                      payload.parts.find(p => p.mimeType === 'text/html');
      
      if (textPart) return this._extractGmailBody(textPart);

      // Recursive search in sub-parts
      for (const part of payload.parts) {
        const body = this._extractGmailBody(part);
        if (body) return body;
      }
    }

    return '';
  }
}

export default new ProviderService();
