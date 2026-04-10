import express from 'express';
import providerService from '../services/providerService.js';

const router = express.Router();

/**
 * GET /api/provider/:provider/contacts?user_id=...
 * Proxies the request to Google or Outlook, handling token refresh automatically.
 */
router.get('/:provider/contacts', async (req, res) => {
  const { provider } = req.params;
  const { user_id } = req.query;

  if (!user_id) {
    return res.status(400).json({ error: 'user_id query parameter is required' });
  }

  try {
    let contacts = [];
    if (provider === 'google') {
      contacts = await providerService.getGoogleContacts(user_id);
    } else if (provider === 'azure' || provider === 'outlook') {
      contacts = await providerService.getOutlookContacts(user_id);
    } else {
      return res.status(400).json({ error: `Unsupported provider: ${provider}` });
    }

    res.json({ contacts });
  } catch (error) {
    console.error(`Provider Route Error (${provider}):`, error);
    res.status(error.status || 500).json({ 
      error: error.message,
      refresh_required: error.message.includes('missing in backend .env')
    });
  }
});

export default router;
