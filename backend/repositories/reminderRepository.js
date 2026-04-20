import sql from '../db.js';

class ReminderRepository {
  async upsert(reminder) {
    if (!reminder.user_id || !reminder.contact_id) {
      throw new Error('Missing mandatory IDs for reminder');
    }

    const dbData = {
      user_id: reminder.user_id,
      contact_id: reminder.contact_id,
      type: reminder.type.toUpperCase(),
      due_date: reminder.due_date || new Date().toISOString(),
      description: reminder.description || '(No Description)',
      status: reminder.status || 'PENDING',
      external_id: reminder.external_id || null
    };

    const [result] = await sql`
      INSERT INTO reminders ${sql(dbData, 'user_id', 'contact_id', 'type', 'due_date', 'description', 'status', 'external_id')}
      ON CONFLICT (external_id) WHERE external_id IS NOT NULL
      DO UPDATE SET
        due_date = EXCLUDED.due_date,
        description = EXCLUDED.description,
        status = EXCLUDED.status
      RETURNING *
    `;
    return result;
  }

  async findPendingByUserId(userId) {
    return await sql`
      SELECT r.*, c.name as first_name, c.email as contact_email
      FROM reminders r
      JOIN contacts c ON r.contact_id = c.id
      WHERE r.user_id = ${userId} AND r.status = 'PENDING'
      ORDER BY r.due_date ASC
    `;
  }

  async updateStatus(id, status) {
    const [result] = await sql`
      UPDATE reminders
      SET status = ${status}
      WHERE id = ${id}
      RETURNING *
    `;
    return result;
  }

  async deletePast(userId) {
    return await sql`
      DELETE FROM reminders
      WHERE user_id = ${userId} AND due_date < NOW()
    `;
  }
}

export default new ReminderRepository();
