import contactRepository from '../repositories/contactRepository.js';

/**
 * ContactService (Pattern: Service Layer)
 * Core business logic for managing the user's permanent contact list.
 */
class ContactService {
  async getUserContacts(user_id) {
    if (!user_id) throw new Error('User ID is required');
    return await contactRepository.getContactsByUserId(user_id);
  }

  async importContacts(user_id, contacts) {
    if (!user_id) throw new Error('User ID is required');
    
    // Enrich with user_id
    const enriched = contacts.map(c => ({
      ...c,
      name: c.name || c.email || 'Unknown Contact',
      user_id,
      source: c.source || 'imported'
    }));

    return await contactRepository.bulkImport(enriched);
  }

  async addManualContact(user_id, contactData) {
    return await contactRepository.createContact({
      user_id,
      ...contactData,
      source: 'manual'
    });
  }

  async deleteContact(user_id, contact_id) {
    return await contactRepository.deleteContact(contact_id, user_id);
  }
}

export default new ContactService();
