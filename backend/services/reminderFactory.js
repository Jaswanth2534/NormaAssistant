/**
 * ReminderFactory (Pattern: Factory)
 * Centralizes the creation of different reminder types.
 */
class ReminderFactory {
  /**
   * Create a standard reminder object for the database.
   */
  static createReminder(type, userId, contactId, dueDate, description, externalId = null) {
    return {
      user_id: userId,
      contact_id: contactId,
      type: type, // 'MANUAL', 'CALENDAR', 'HEALTH'
      due_date: dueDate,
      description: description,
      status: 'PENDING',
      external_id: externalId
    };
  }

  static createManualReminder(userId, contactId, dueDate, description) {
    return this.createReminder('MANUAL', userId, contactId, dueDate, description);
  }

  static createHealthReminder(userId, contactId, contactName, daysSince) {
    const description = `It's been ${daysSince} days since you last interacted with ${contactName}. Time to catch up!`;
    const dueDate = new Date().toISOString();
    // One per week max to prevent spam
    const externalId = `health_${contactId}_${Math.floor(Date.now() / (1000 * 60 * 60 * 24 * 7))}`;
    
    return this.createReminder('HEALTH', userId, contactId, dueDate, description, externalId);
  }

  static createCalendarReminder(userId, contactId, event) {
    const description = `${event.subject} \n\n ${event.content}`;
    return this.createReminder('CALENDAR', userId, contactId, event.date, description, event.external_id);
  }
}

export default ReminderFactory;
