import sql from '../db.js';

class InteractionRepository {
  async create(interaction) {
    if (!interaction.user_id || !interaction.contact_id) {
      console.error('[DB Error] Cannot create interaction without user_id and contact_id', interaction);
      throw new Error('Missing mandatory IDs for interaction');
    }

    const dbData = {
      user_id: interaction.user_id,
      contact_id: interaction.contact_id,
      type: (interaction.interaction_type || interaction.type || 'note').toLowerCase(),
      subject: interaction.subject || interaction.content?.substring(0, 100) || '(No Subject)',
      content: interaction.content || '',
      date: interaction.date || new Date().toISOString(),
      external_id: interaction.external_id || null,
      thread_id: interaction.thread_id || null
    };

    const [result] = await sql`
      INSERT INTO interactions ${sql(dbData, 'user_id', 'contact_id', 'type', 'subject', 'content', 'date', 'external_id', 'thread_id')}
      RETURNING *
    `;
    return result;
  }

  async upsert(interaction) {
    if (!interaction.user_id || !interaction.contact_id) {
      console.error('[DB Error] Cannot upsert interaction without user_id and contact_id', interaction);
      throw new Error('Missing mandatory IDs for interaction');
    }

    const dbData = {
      user_id: interaction.user_id,
      contact_id: interaction.contact_id,
      type: (interaction.interaction_type || interaction.type || 'note').toLowerCase(),
      subject: interaction.subject || interaction.content?.substring(0, 100) || '(No Subject)',
      content: interaction.content || '',
      date: interaction.date || new Date().toISOString(),
      external_id: interaction.external_id || null,
      thread_id: interaction.thread_id || null
    };

    const [result] = await sql`
      INSERT INTO interactions ${sql(dbData, 'user_id', 'contact_id', 'type', 'subject', 'content', 'date', 'external_id', 'thread_id')}
      ON CONFLICT (user_id, contact_id, external_id) WHERE external_id IS NOT NULL
      DO UPDATE SET
        subject = EXCLUDED.subject,
        content = EXCLUDED.content,
        date = EXCLUDED.date,
        type = EXCLUDED.type,
        thread_id = EXCLUDED.thread_id
      RETURNING *
    `;
    return result;
  }

  async findByContactId(contactId) {
    return await sql`
      SELECT * FROM interactions 
      WHERE contact_id = ${contactId} 
      ORDER BY date DESC
    `;
  }

  async findLatestByContactId(contactId) {
    const [result] = await sql`
      SELECT * FROM interactions 
      WHERE contact_id = ${contactId} 
      ORDER BY date DESC 
      LIMIT 1
    `;
    return result;
  }

  async getRecentByUserId(userId, limit = 5) {
    return await sql`
      SELECT i.*, c.name as contact_name, c.email as contact_email
      FROM interactions i
      JOIN contacts c ON i.contact_id = c.id
      WHERE i.user_id = ${userId}
      ORDER BY i.date DESC
      LIMIT ${limit}
    `;
  }

  async delete(id) {
    await sql`DELETE FROM interactions WHERE id = ${id}`;
  }

  /**
   * Update an interaction with AI-generated metadata.
   * Called after background enrichment completes.
   */
  async updateAiMetadata(id, { ai_metadata, ai_status, tags }) {
    const [result] = await sql`
      UPDATE interactions
      SET
        ai_metadata = ${sql.json(ai_metadata)},
        ai_status = ${ai_status || 'enriched'},
        tags = ${tags || []}
      WHERE id = ${id}
      RETURNING *
    `;
    return result;
  }

  /**
   * Find all interactions for a user across all contacts (for expert view).
   */
  async findByUserId(userId) {
    return await sql`
      SELECT interactions.*, contacts.name AS contact_name
      FROM interactions
      JOIN contacts ON interactions.contact_id = contacts.id
      WHERE interactions.user_id = ${userId}
      ORDER BY interactions.date DESC
    `;
  }

  /**
   * Find all un-enriched interactions for a contact (for background processing after sync).
   */
  async findRawByContactId(contactId) {
    return await sql`
      SELECT * FROM interactions
      WHERE contact_id = ${contactId}
        AND (ai_status = 'raw' OR ai_status IS NULL)
        AND content IS NOT NULL
        AND LENGTH(content) > 10
      ORDER BY date DESC
      LIMIT 20
    `;
  }
}

export default new InteractionRepository();
