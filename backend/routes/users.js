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

router.post('/sync-tokens', async (req, res) => {
  const { 
    supabase_id, 
    google_token, 
    google_refresh_token, 
    outlook_token, 
    outlook_refresh_token 
  } = req.body;
  try {
    const user = await userService.syncTokens(supabase_id, { 
      google_token, 
      google_refresh_token, 
      outlook_token, 
      outlook_refresh_token 
    });
    res.status(200).json({ user });
  } catch (error) {
    console.error('Error in /users/sync-tokens:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/users/:supabase_id
 * Returns the full user profile including tokens.
 */
router.get('/:supabase_id', async (req, res) => {
  const { supabase_id } = req.params;
  try {
    const user = await userService.getUserProfile(supabase_id);
    res.status(200).json({ user });
  } catch (error) {
    console.error('Error in GET /users/:id:', error);
    res.status(404).json({ error: error.message });
  }
});

/**
 * DELETE /api/users/:supabase_id
 * Deletes a user account from the system.
 */
router.delete('/:supabase_id', async (req, res) => {
  const { supabase_id } = req.params;

  try {
    await userService.deleteUserAccount(supabase_id);
    res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Error in DELETE /users:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
