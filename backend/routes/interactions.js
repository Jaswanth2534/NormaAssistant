import express from 'express';
import interactionService from '../services/interactionService.js';
import contactRepository from '../repositories/contactRepository.js';

const router = express.Router();

/**
 * GET /api/interactions/health/:user_id
 * Returns inactivity stats for all contacts.
 */
router.get('/health/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const health = await interactionService.getRelationshipHealth(user_id);
    res.json({ health });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/interactions/:contact_id?supabase_id=...&sync=true
 * Returns chronological timeline for a contact.
 */
router.get('/:contact_id', async (req, res) => {
  const { contact_id } = req.params;
  const { supabase_id, sync } = req.query;

  try {
    // 1. Fetch contact to get email and user_id context
    const [contact] = await contactRepository.findById(contact_id);
    if (!contact) return res.status(404).json({ error: 'Contact not found' });

    // 2. Fetch and optionally sync interactions
    const interactions = await interactionService.getInteractions(supabase_id, contact, sync === 'true');
    res.json({ interactions });
  } catch (error) {
    console.error('Interactions Route Error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/interactions
 * Add a manual interaction (meeting, note).
 */
router.post('/', async (req, res) => {
  console.log('[DEBUG] POST /api/interactions body:', req.body);
  const { user_id, contact_id, interaction_type, subject, content, date } = req.body;
  try {
    const interaction = await interactionService.addManualInteraction({
      user_id,
      contact_id,
      interaction_type,
      subject: subject || (interaction_type === 'note' ? 'Manual Note' : 'Meeting'),
      content,
      date: date || new Date().toISOString(),
      external_id: null
    });
    res.json({ interaction });
  } catch (error) {
    console.error('[ERROR] POST /api/interactions:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/interactions/dedup/:contact_id
 * Remove duplicate interactions (same subject + date) for a contact.
 * Keeps the record with the lowest ID.
 */
router.post('/dedup/:contact_id', async (req, res) => {
  const { contact_id } = req.params;
  try {
    const sql = (await import('../db.js')).default;
    // Delete rows that are not the "first" (by creation order via ctid) per subject+date+type
    const result = await sql`
      DELETE FROM interactions
      WHERE contact_id = ${contact_id}
        AND external_id IS NOT NULL
        AND ctid NOT IN (
          SELECT DISTINCT ON (subject, date::date, type) ctid
          FROM interactions
          WHERE contact_id = ${contact_id}
            AND external_id IS NOT NULL
          ORDER BY subject, date::date, type, ctid
        )
    `;
    console.log(`[Dedup] Removed ${result.count} duplicate interactions for contact ${contact_id}`);
    res.json({ removed: result.count });
  } catch (error) {
    console.error('[Dedup Error]', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
