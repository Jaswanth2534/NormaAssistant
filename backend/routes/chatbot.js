import express from 'express';
import chatbotService from '../services/chatbotService.js';

const router = express.Router();

/**
 * POST /api/chatbot/query
 * Body:
 * {
 *   user_id: string (supabase id),
 *   query: string,
 *   filters?: {
 *     interactionType?: string,
 *     tags?: string[],
 *     dateFrom?: string,
 *     dateTo?: string,
 *     contactName?: string
 *   }
 * }
 */
router.post('/query', async (req, res) => {
  const { user_id, query, filters } = req.body;

  if (!user_id || !query) {
    return res.status(400).json({ error: 'Missing required fields: user_id, query' });
  }

  try {
    const result = await chatbotService.query({
      supabaseUserId: user_id,
      query,
      filters: filters || {},
    });

    res.json(result);
  } catch (error) {
    console.error('[Chatbot Query Error]', error);
    res.status(500).json({ error: error.message || 'Chatbot query failed' });
  }
});

export default router;
