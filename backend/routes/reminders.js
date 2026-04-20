import express from 'express';
import reminderService from '../services/reminderService.js';
import userRepository from '../repositories/userRepository.js';
import interactionService from '../services/interactionService.js';
import contactRepository from '../repositories/contactRepository.js';
import healthAlertService from '../services/healthAlertService.js';

const router = express.Router();

// Get user from auth mock
const extractUserId = async (req) => {
  const userId = req.headers['x-user-id'];
  if (userId) {
     const user = await userRepository.findBySupabaseId(userId);
     if (user) return user.id;
     return userId; // Fallback
  }
  const devUser = await userRepository.findByEmail('test@example.com') || await userRepository.findBySupabaseId('some-test-id');
  return devUser ? devUser.id : null;
};

// GET /api/reminders
router.get('/', async (req, res) => {
  try {
    const userId = await extractUserId(req);
    // If no explicit test user found, let's grab whichever is first in DB for local testing
    let activeId = userId;
    if (!activeId) {
      // Find any user
      const { default: sql } = await import('../db.js');
      const [u] = await sql`SELECT id FROM users LIMIT 1`;
      activeId = u?.id;
    }

    if (!activeId) return res.status(401).json({ error: 'User not found' });
    
    // getPendingReminders implicitly runs the auto health-check locally
    const reminders = await reminderService.getPendingReminders(activeId);
    res.json({ status: 'success', data: reminders });
  } catch (error) {
    console.error('[Reminders] Fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/reminders/:id/delete (Replaces PATCH status for simplicity)
router.patch('/:id/status', async (req, res) => {
  try {
    const { id } = req.params;
    const { default: sql } = await import('../db.js');
    await sql`DELETE FROM reminders WHERE id = ${id}`;
    res.json({ status: 'success', message: 'Reminder deleted (marked as done)' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/reminders
router.post('/', async (req, res) => {
  try {
    const userId = await extractUserId(req);
    if (!userId) return res.status(401).json({ error: 'User not found' });
    
    let activeId = userId;
    if (!activeId) {
      const { default: sql } = await import('../db.js');
      const [u] = await sql`SELECT id FROM users LIMIT 1`;
      activeId = u?.id;
    }

    const { contact_id, type, due_date, description } = req.body;
    
    const { default: reminderRepository } = await import('../repositories/reminderRepository.js');
    const reminder = await reminderRepository.upsert({
      user_id: activeId,
      contact_id,
      type: type || 'MANUAL',
      due_date: due_date,
      description: description,
      status: 'PENDING',
      external_id: `manual_${Date.now()}`
    });

    res.json({ status: 'success', data: reminder });
  } catch (error) {
    console.error('[Reminders] Create error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/reminders/sync
// Sync Now button trigger
router.post('/sync', async (req, res) => {
  try {
    const supabaseId = req.headers['x-user-id'];
    if (!supabaseId) return res.status(401).json({ error: 'Supabase ID missing' });

    const user = await userRepository.findBySupabaseId(supabaseId);
    if (!user) return res.status(401).json({ error: 'User not found' });

    // Fetch all contacts to sync using the correct method
    const contacts = await contactRepository.getContactsByUserId(user.id);
    let synced = 0;
    for (const contact of contacts) {
      if (contact.email) {
        await interactionService.getInteractions(user.supabase_id, contact, true);
        synced++;
      }
    }

    // After syncing, recreate the health alerts dynamically
    await healthAlertService.checkAndGenerateHealthReminders(user.id);
    
    // Task: cleanup stale reminders automatically during sync
    await reminderService.cleanupStaleReminders(user.id);

    res.json({ status: 'success', message: `Synced ${synced} contacts` });
  } catch (error) {
    console.error('[SyncNow] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/reminders/cleanup
router.post('/cleanup', async (req, res) => {
  try {
    const userId = await extractUserId(req);
    if (!userId) return res.status(401).json({ error: 'User not found' });
    
    await reminderService.cleanupStaleReminders(userId);
    res.json({ status: 'success', message: 'Stale reminders cleaned up' });
  } catch (error) {
    console.error('[Reminders] Cleanup error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
