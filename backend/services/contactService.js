import contactRepository from '../repositories/contactRepository.js';
import userRepository from '../repositories/userRepository.js';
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
    const user = await userRepository.findBySupabaseId(user_id);
    if (!user) throw new Error(`User not found for Supabase ID: ${user_id}`);
    return await this.repository.getContactsByUserId(user.id);
  }

  async importContacts(user_id, contacts) {
    if (!user_id) throw new Error('User ID is required');
    const user = await userRepository.findBySupabaseId(user_id);
    if (!user) throw new Error(`User not found for Supabase ID: ${user_id}`);
    
    const enriched = contacts.map(c => ({
      ...c,
      name: c.name || c.email || 'Unknown Contact',
      user_id: user.id,
      source: c.source || 'imported'
    }));

    return await this.repository.bulkImport(enriched);
  }

  async addManualContact(user_id, contactData) {
    const user = await userRepository.findBySupabaseId(user_id);
    if (!user) throw new Error(`User not found for Supabase ID: ${user_id}`);
    const command = new AddContactCommand(this, user.id, contactData);
    return await this.invoker.executeCommand(command);
  }

  async updateContact(user_id, contact_id, contactData) {
    if (!user_id || !contact_id) throw new Error('IDs are required');
    const user = await userRepository.findBySupabaseId(user_id);
    if (!user) throw new Error(`User not found for Supabase ID: ${user_id}`);
    const command = new UpdateContactCommand(this, user.id, contact_id, contactData);
    return await this.invoker.executeCommand(command);
  }

  async deleteContact(user_id, contact_id) {
    const user = await userRepository.findBySupabaseId(user_id);
    if (!user) throw new Error(`User not found for Supabase ID: ${user_id}`);
    const command = new DeleteContactCommand(this, user.id, contact_id);
    return await this.invoker.executeCommand(command);
  }
}

export default new ContactService();
