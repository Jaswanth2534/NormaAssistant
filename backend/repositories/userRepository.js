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
      RETURNING id, supabase_id, email, name, created_at, updated_at
    `;
    return result[0];
  }

  /**
   * Finds a user by their Supabase ID.
   * @param {string} supabase_id 
   * @returns {Promise<Object|null>}
   */
  async findBySupabaseId(supabase_id) {
    const result = await sql`
      SELECT * FROM users WHERE supabase_id = ${supabase_id}
    `;
    return result[0] || null;
  }
}

export default new UserRepository();
