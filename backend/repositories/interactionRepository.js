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
      type: (interaction.interaction_type || interaction.type || 'note').toUpperCase(),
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
      type: (interaction.interaction_type || interaction.type || 'note').toUpperCase(),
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

  async delete(id) {
    await sql`DELETE FROM interactions WHERE id = ${id}`;
  }
}

export default new InteractionRepository();
