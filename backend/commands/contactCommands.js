/**
 * Command Pattern Implementation
 * Strict GOF implementation to manage Contact operations.
 */

// Command Interface (Abstract Base)
class Command {
  async execute() {
    throw new Error("Method 'execute()' must be implemented");
  }
}

// Concrete Commands
class AddContactCommand extends Command {
  constructor(contactService, user_id, contactData) {
    super();
    this.contactService = contactService;
    this.user_id = user_id;
    this.contactData = contactData;
  }

  async execute() {
    return await this.contactService.repository.createContact({
      user_id: this.user_id,
      ...this.contactData,
      source: 'manual'
    });
  }
}

class UpdateContactCommand extends Command {
  constructor(contactService, user_id, contact_id, contactData) {
    super();
    this.contactService = contactService;
    this.user_id = user_id;
    this.contact_id = contact_id;
    this.contactData = contactData;
  }

  async execute() {
    return await this.contactService.repository.updateContact(
      this.contact_id, 
      this.user_id, 
      this.contactData
    );
  }
}

class DeleteContactCommand extends Command {
  constructor(contactService, user_id, contact_id) {
    super();
    this.contactService = contactService;
    this.user_id = user_id;
    this.contact_id = contact_id;
  }

  async execute() {
    return await this.contactService.repository.deleteContact(
      this.contact_id, 
      this.user_id
    );
  }
}

// Invoker Class
class CommandInvoker {
  async executeCommand(command) {
    console.log(`Executing Command: ${command.constructor.name}`);
    return await command.execute();
  }
}

export {
  AddContactCommand,
  UpdateContactCommand,
  DeleteContactCommand,
  CommandInvoker
};
