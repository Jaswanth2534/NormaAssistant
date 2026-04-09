import express from 'express';
import sql from '../db.js';

const router = express.Router();

/**
 * POST /api/users/upsert
 * Upserts a user into the users table after Supabase Auth signup/login.
 * Body: { supabase_id, email, name }
 */
router.post('/upsert', async (req, res) => {
  const { supabase_id, email, name } = req.body;

  if (!supabase_id || !email) {
    return res.status(400).json({ error: 'supabase_id and email are required' });
  }

  try {
    const result = await sql`
      INSERT INTO users (supabase_id, email, name)
      VALUES (${supabase_id}, ${email}, ${name || null})
      ON CONFLICT (supabase_id)
      DO UPDATE SET
        email = EXCLUDED.email,
        name = COALESCE(EXCLUDED.name, users.name),
        updated_at = CURRENT_TIMESTAMP
      RETURNING id, supabase_id, email, name, created_at
    `;
    res.status(200).json({ user: result[0] });
  } catch (error) {
    console.error('Error upserting user:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
