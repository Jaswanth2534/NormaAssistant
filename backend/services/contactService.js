import contactRepository from '../repositories/contactRepository.js';
import { 
  AddContactCommand, 
  UpdateContactCommand, 
  DeleteContactCommand, 
  CommandInvoker 
} from '../commands/contactCommands.js';

class ContactService {
  constructor() {
    this.repository = contactRepository;
    this.invoker = new CommandInvoker();
  }

  async getUserContacts(user_id) {
    if (!user_id) throw new Error('User ID is required');
    return await this.repository.getContactsByUserId(user_id);
  }

  async importContacts(user_id, contacts) {
    if (!user_id) throw new Error('User ID is required');
    
    const enriched = contacts.map(c => ({
      ...c,
      name: c.name || c.email || 'Unknown Contact',
      user_id,
      source: c.source || 'imported'
    }));

    return await this.repository.bulkImport(enriched);
  }

  async addManualContact(user_id, contactData) {
    const command = new AddContactCommand(this, user_id, contactData);
    return await this.invoker.executeCommand(command);
  }

  async updateContact(user_id, contact_id, contactData) {
    if (!user_id || !contact_id) throw new Error('IDs are required');
    const command = new UpdateContactCommand(this, user_id, contact_id, contactData);
    return await this.invoker.executeCommand(command);
  }

  async deleteContact(user_id, contact_id) {
    const command = new DeleteContactCommand(this, user_id, contact_id);
    return await this.invoker.executeCommand(command);
  }
}

export default new ContactService();
