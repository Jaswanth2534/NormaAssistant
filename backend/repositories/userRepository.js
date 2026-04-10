import sql from '../db.js';

/**
 * UserRepository (Pattern: Information Expert / Repository)
 * Responsible for raw database operations on the users table.
 */
class UserRepository {
  /**
   * Upserts a user record into the database.
   * @param {Object} userData - User information 
   * @returns {Promise<Object>} The upserted user record
   */
  async upsertUser({ supabase_id, email, name }) {
    const result = await sql`
      INSERT INTO users (supabase_id, email, name)
      VALUES (${supabase_id}, ${email}, ${name || null})
      ON CONFLICT (supabase_id)
      DO UPDATE SET
        email = EXCLUDED.email,
        name = COALESCE(EXCLUDED.name, users.name),
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, supabase_id, email, name, google_token, google_refresh_token, outlook_token, outlook_refresh_token, created_at, updated_at
    `;
    return result[0];
  }

  /**
   * Updates only the provider tokens for a user.
   */
  async updateTokens(supabase_id, { google_token = null, google_refresh_token = null, outlook_token = null, outlook_refresh_token = null } = {}) {
    // Definitive logic guard: Never allow the same refresh token to be saved to both slots
    if (google_refresh_token && outlook_refresh_token && google_refresh_token === outlook_refresh_token) {
      console.error(`[CRITICAL] Data corruption prevented for ${supabase_id}: Same refresh token sent for both providers!`);
      throw new Error('Internal Error: Provider token collision detected');
    }

    console.log(`[DB] Updating tokens for ${supabase_id}. G_Len: ${google_token?.length || 0}, G_Refresh_Len: ${google_refresh_token?.length || 0}, O_Len: ${outlook_token?.length || 0}, O_Refresh_Len: ${outlook_refresh_token?.length || 0}`);
    const result = await sql`
      UPDATE users 
      SET 
        google_token = COALESCE(NULLIF(${google_token}, NULL), google_token),
        google_refresh_token = COALESCE(NULLIF(${google_refresh_token}, NULL), google_refresh_token),
        outlook_token = COALESCE(NULLIF(${outlook_token}, NULL), outlook_token),
        outlook_refresh_token = COALESCE(NULLIF(${outlook_refresh_token}, NULL), outlook_refresh_token),
        updated_at = CURRENT_TIMESTAMP
      WHERE supabase_id = ${supabase_id}
      RETURNING *
    `;
    return result[0];
  }

  /**
   * Finds a user by their Supabase ID.
   */
  async findBySupabaseId(supabase_id) {
    const result = await sql`
      SELECT * FROM users WHERE supabase_id = ${supabase_id}
    `;
    return result[0] || null;
  }

  /**
   * Deletes a user and their associated data.
   * Note: Deleting from auth.users requires superuser privileges or a bypass.
   * @param {string} supabase_id 
   * @returns {Promise<void>}
   */
  async deleteBySupabaseId(supabase_id) {
    await sql.begin(async sql => {
      // 1. Delete from application users table (Cascades to contacts/interactions)
      await sql`DELETE FROM users WHERE supabase_id = ${supabase_id}`;

      // 2. Delete from Supabase internal auth table
      await sql`DELETE FROM auth.users WHERE id = ${supabase_id}`;
    });
  }
}

export default new UserRepository();
