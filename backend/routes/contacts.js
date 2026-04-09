import express from 'express';
import contactService from '../services/contactService.js';

const router = express.Router();

/**
 * GET /api/contacts/:user_id
 * Returns all locally stored contacts for a user.
 */
router.get('/:user_id', async (req, res) => {
  try {
    const contacts = await contactService.getUserContacts(req.params.user_id);
    res.json({ contacts });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/contacts/import
 * Selective import of contacts from a provider.
 */
router.post('/import', async (req, res) => {
  const { user_id, contacts } = req.body;
  console.log('Bulk Import Request:', { user_id, count: contacts?.length });
  try {
    const result = await contactService.importContacts(user_id, contacts);
    res.json({ message: `Successfully imported ${result.length} contacts`, result });
  } catch (error) {
    console.error('Import Route Error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/contacts/manual
 * Adds a single manual contact.
 */
router.post('/manual', async (req, res) => {
  const { user_id, contact } = req.body;
  try {
    const result = await contactService.addManualContact(user_id, contact);
    res.json({ contact: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /api/contacts/:user_id/:contact_id
 */
router.put('/:user_id/:contact_id', async (req, res) => {
  const { user_id, contact_id } = req.params;
  const { contact } = req.body;
  try {
    const result = await contactService.updateContact(user_id, contact_id, contact);
    res.json({ contact: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/contacts/:user_id/:contact_id
 */
router.delete('/:user_id/:contact_id', async (req, res) => {
  const { user_id, contact_id } = req.params;
  try {
    await contactService.deleteContact(user_id, contact_id);
    res.json({ message: 'Contact deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
