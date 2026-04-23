import express from 'express';
import interactionService from '../services/interactionService.js';
import contactRepository from '../repositories/contactRepository.js';
import userRepository from '../repositories/userRepository.js';
import interactionRepository from '../repositories/interactionRepository.js';

const router = express.Router();

/**
 * GET /api/interactions/health/:user_id
 * Returns inactivity stats for all contacts.
 */
router.get('/health/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const { default: userRepository } = await import('../repositories/userRepository.js');
    const user = await userRepository.findBySupabaseId(user_id);
    const activeUserId = user ? user.id : user_id;
    
    const health = await interactionService.getRelationshipHealth(activeUserId);
    res.json({ health });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/interactions/analyze
 * Task 5: Analyze raw text with AI (no save). Returns structured metadata.
 * Used by the Expert Log "Analyze" button.
 */
router.post('/analyze', async (req, res) => {
  const { rawText, contactName } = req.body;
  if (!rawText || rawText.trim().length < 6) {
    return res.status(400).json({
      error: 'Text is too short to analyze. Please write at least a sentence describing what happened.',
    });
  }
  try {
    const metadata = await interactionService.analyzeText(rawText, contactName || '');
    res.json({ metadata });
  } catch (error) {
    console.error('[Analyze Route Error]', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/interactions/ai-save
 * Task 5: Save an Expert Log interaction with user-reviewed AI metadata.
 */
router.post('/ai-save', async (req, res) => {
  const { user_id, contact_id, rawText, ai_metadata, date } = req.body;
  if (!user_id || !contact_id || !rawText) {
    return res.status(400).json({ error: 'Missing required fields: user_id, contact_id, rawText.' });
  }
  try {
    const interaction = await interactionService.addAIInteraction({
      user_id,
      contact_id,
      interaction_type: ai_metadata?.interactionType || 'note',
      subject: ai_metadata?.summary || rawText.substring(0, 100),
      content: rawText,
      date: (ai_metadata?.detectedDate) || date || new Date().toISOString(),
      external_id: null,
      ai_metadata,
    });
    res.json({ interaction });
  } catch (error) {
    console.error('[AI-Save Route Error]', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/interactions/enrich/:contact_id
 * Task 5: Trigger background AI enrichment for ALL raw (un-enriched) interactions
 * of a contact. Called on page load so existing interactions also get enriched.
 */
router.post('/enrich/:contact_id', async (req, res) => {
  const { contact_id } = req.params;
  const { contactName } = req.body;

  if (!process.env.GEMINI_API_KEY) {
    return res.json({ message: 'AI not configured. Skipping enrichment.', count: 0 });
  }

  try {
    const [contact] = await contactRepository.findById(contact_id);
    const name = contactName || contact?.name || '';
    // Fire-and-forget enrichment — respond immediately
    interactionService.enrichContactInteractions(contact_id, name).catch(err => {
      console.error('[Enrich Route Error]', err.message);
    });
    res.json({ message: 'AI enrichment started in background.', contactId: contact_id });
  } catch (error) {
    console.error('[Enrich Route Error]', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/interactions/recent/:user_id
 * Returns the most recent interactions across all contacts.
 */
router.get('/recent/:user_id', async (req, res) => {
  const { user_id } = req.params;
  try {
    const user = await userRepository.findBySupabaseId(user_id);
    const activeUserId = user ? user.id : user_id;
    console.log(`[Recent] SupabaseID: ${user_id} -> ActiveID: ${activeUserId}`);

    const recent = await interactionRepository.getRecentByUserId(activeUserId, 5);
    console.log(`[Recent] Found ${recent.length} interactions`);
    res.json({ recent });
  } catch (error) {
    console.error('Recent Interactions Error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/interactions/:contact_id?supabase_id=...&sync=true
 * Returns chronological timeline for a contact.
 * If provider sync fails (e.g. expired OAuth token), returns existing DB data gracefully.
 */
router.get('/:contact_id', async (req, res) => {
  const { contact_id } = req.params;
  const { supabase_id, sync } = req.query;
  const tStart = Date.now();

  try {
    let interactions = [];
    let syncError = null;
    let fallbackContact = { id: contact_id }; // Mock contact for sync=false

    if (sync === 'true') {
      // 1. Fetch contact to get email and user_id context (Only needed for full sync)
      const [contact] = await contactRepository.findById(contact_id);
      if (!contact) return res.status(404).json({ error: 'Contact not found' });

      try {
        interactions = await interactionService.getInteractions(supabase_id, contact, true);
      } catch (syncErr) {
        syncError = syncErr.message;
        console.warn(`[Sync Warning] Provider sync failed for contact ${contact_id}: ${syncErr.message}`);
        // Fall back to reading directly from DB
        interactions = await interactionService.getInteractions(supabase_id, fallbackContact, false);
      }
    } else {
      // 2. Fast Path: Read from DB immediately without fetching contact details
      const tServiceStart = Date.now();
      interactions = await interactionService.getInteractions(supabase_id, fallbackContact, false);
      const tServiceEnd = Date.now();
      console.log(`[Timer Backend] getInteractions (DB + processing) took: ${tServiceEnd - tServiceStart}ms`);
    }

    const tEnd = Date.now();
    console.log(`[Timer Backend] Total sync=${sync} request processed in: ${tEnd - tStart}ms`);

    // 3. Task 5: Trigger background AI enrichment after sync (fire-and-forget)
    if (sync === 'true' && process.env.GEMINI_API_KEY && !syncError) {
      interactionService.enrichContactInteractions(contact_id, contact.name).catch(err => {
        console.error('[Sync Enrichment Error]', err.message);
      });
    }

    res.json({ interactions, syncError });
  } catch (error) {
    console.error('Interactions Route Error:', error);
    res.status(500).json({ error: error.message });
  }
});


/**
 * POST /api/interactions
 * Add a manual interaction (Quick Log).
 * Background AI enrichment is triggered automatically in the service.
 */
router.post('/', async (req, res) => {
  console.log('[DEBUG] POST /api/interactions body:', req.body);
  const { user_id, contact_id, interaction_type, subject, content, date, contact_name } = req.body;
  try {
    const interaction = await interactionService.addManualInteraction({
      user_id,
      contact_id,
      interaction_type,
      subject: subject || (interaction_type === 'note' ? 'Manual Note' : 'Meeting'),
      content,
      date: date || new Date().toISOString(),
      external_id: null,
      contact_name: contact_name || '',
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
 */
router.post('/dedup/:contact_id', async (req, res) => {
  const { contact_id } = req.params;
  try {
    const sql = (await import('../db.js')).default;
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
