import sql from '../db.js';

/**
 * ContactRepository
 * Responsible for raw database operations on the contacts table.
 */
class ContactRepository {
  async createContact({ user_id, name, email, source, provider_id }) {
    const result = await sql`
      INSERT INTO contacts (user_id, name, email, source, provider_id)
      VALUES (${user_id}, ${name}, ${email || null}, ${source}, ${provider_id || null})
      RETURNING *
    `;
    return result[0];
  }

  async getContactsByUserId(user_id) {
    return await sql`
      SELECT * FROM contacts 
      WHERE user_id = ${user_id} 
      ORDER BY name ASC
    `;
  }

  async bulkImport(contacts) {
    if (contacts.length === 0) return [];
    
    try {
      // Bulk insert using postgres.js helper
      const result = await sql`
        INSERT INTO contacts ${sql(contacts, 'user_id', 'name', 'email', 'source', 'provider_id')}
        ON CONFLICT DO NOTHING
        RETURNING *
      `;
      return result;
    } catch (error) {
      console.error('Database Bulk Import Error:', error);
      throw error;
    }
  }

  async updateContact(id, user_id, { name, email }) {
    const result = await sql`
      UPDATE contacts 
      SET 
        name = ${name},
        email = ${email || null},
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id} AND user_id = ${user_id}
      RETURNING *
    `;
    return result[0];
  }

  async deleteContact(id, user_id) {
    await sql`
      DELETE FROM contacts 
      WHERE id = ${id} AND user_id = ${user_id}
    `;
  }
}

export default new ContactRepository();
