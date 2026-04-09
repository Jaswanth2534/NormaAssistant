import express from 'express';
import userService from '../services/userService.js';

const router = express.Router();

/**
 * POST /api/users/upsert
 * Delegates to UserService to upsert a user into the DB.
 */
router.post('/upsert', async (req, res) => {
  const { supabase_id, email, name } = req.body;

  try {
    const user = await userService.syncUserWithSupabase({ supabase_id, email, name });
    res.status(200).json({ user });
  } catch (error) {
    console.error('Error in /users/upsert:', error);
    res.status(error.message.includes('missing') ? 400 : 500).json({ error: error.message });
  }
});

export default router;
