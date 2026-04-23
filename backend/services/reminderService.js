import reminderRepository from '../repositories/reminderRepository.js';
import ReminderFactory from './reminderFactory.js';
import healthAlertService from './healthAlertService.js';

/**
 * ReminderService (Pattern: Facade & Factory)
 * Handles standard manual and calendar reminders.
 */
class ReminderService {
  async getPendingReminders(userId) {
    // Standard reminders fetch
    // Note: Health alerts are now independently handled via HealthAlertService and the Observer pattern
    try {
       // We still trigger a background check here for consistency, 
       // but the logic is now encapsulated in healthAlertService.
       await healthAlertService.checkAndGenerateHealthReminders(userId);
       // Cleanup stale reminders so they don't appear before a sync
       await this.cleanupStaleReminders(userId);
    } catch (e) {
       console.error('[ReminderService] Background check failed:', e.message);
    }

    return await reminderRepository.findPendingByUserId(userId);
  }

  async createManualReminder(userId, contactId, dueDate, description) {
    const reminderData = ReminderFactory.createManualReminder(userId, contactId, dueDate, description);
    return await reminderRepository.upsert(reminderData);
  }

  async updateReminderStatus(id, status) {
    return await reminderRepository.updateStatus(id, status);
  }

  async cleanupStaleReminders(userId) {
    return await reminderRepository.deletePast(userId);
  }
}

export default new ReminderService();
