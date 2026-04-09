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
      RETURNING id, supabase_id, email, name, google_token, outlook_token, created_at, updated_at
    `;
    return result[0];
  }

  /**
   * Updates only the provider tokens for a user.
   */
  async updateTokens(supabase_id, { google_token, outlook_token }) {
    const result = await sql`
      UPDATE users 
      SET 
        google_token = COALESCE(${google_token || null}, google_token),
        outlook_token = COALESCE(${outlook_token || null}, outlook_token),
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
