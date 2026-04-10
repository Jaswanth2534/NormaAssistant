import userRepository from '../repositories/userRepository.js';

/**
 * UserService (Pattern: Controller / Indirection)
 * Acts as an intermediary between the router and the repository.
 * Handles business logic and transformations.
 */
class UserService {
  /**
   * Orchestrates the user upsert process.
   * @param {Object} userData 
   * @returns {Promise<Object>}
   */
  async syncUserWithSupabase(userData) {
    if (!userData.supabase_id || !userData.email) {
      throw new Error('Required user data missing for sync');
    }

    // Business logic can be added here (e.g., logging, data transformation, etc.)
    console.log(`Syncing user: ${userData.email} (${userData.supabase_id})`);
    
    return await userRepository.upsertUser(userData);
  }

  /**
   * Retrieves user details.
   * @param {string} supabase_id 
   * @returns {Promise<Object>}
   */
  async getUserProfile(supabase_id) {
    const user = await userRepository.findBySupabaseId(supabase_id);
    if (!user) {
      throw new Error('User not found in system');
    }
    return user;
  }

  /**
   * Fully deletes a user account.
   * @param {string} supabase_id 
   */
  async deleteUserAccount(supabase_id) {
    if (!supabase_id) throw new Error('Supabase ID is required for deletion');
    return await userRepository.deleteBySupabaseId(supabase_id);
  }

  async syncTokens(supabase_id, tokens) {
    if (!supabase_id) throw new Error('Supabase ID is required for token sync');
    console.log('[UserService] syncTokens payload:', {
      supabase_id,
      google_token: tokens.google_token ? 'PRESENT' : 'null',
      google_refresh_len: tokens.google_refresh_token?.length || 0,
      outlook_token: tokens.outlook_token ? 'PRESENT' : 'null',
      outlook_refresh_len: tokens.outlook_refresh_token?.length || 0
    });
    return await userRepository.updateTokens(supabase_id, tokens);
  }
}

export default new UserService();
