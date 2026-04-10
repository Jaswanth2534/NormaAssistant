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

  // --- Private Helper Methods ---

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
}

export default new ProviderService();
