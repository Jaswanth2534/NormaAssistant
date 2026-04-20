import reminderRepository from '../repositories/reminderRepository.js';
import interactionService from './interactionService.js';
import ReminderFactory from './reminderFactory.js';
import eventBus from './eventBus.js';

/**
 * HealthAlertService (Pattern: Observer)
 * Handles relationship health triggers independently of standard reminders.
 */
class HealthAlertService {
  constructor() {
    this.init();
  }

  init() {
    // Listen for new interactions to potentially re-evaluate health
    eventBus.on(eventBus.EVENTS.INTERACTION_CREATED, ({ userId }) => {
      console.log(`[HealthObserver] Interaction detected for user ${userId}. Re-evaluating health...`);
      this.checkAndGenerateHealthReminders(userId);
    });
  }

  async checkAndGenerateHealthReminders(userId) {
    try {
      const healthStats = await interactionService.getRelationshipHealth(userId);
      const THRESHOLD_DAYS = 30;

      for (const stat of healthStats) {
        if (stat.days_since !== null && stat.days_since >= THRESHOLD_DAYS) {
          // Use Factory to create the health reminder object
          const reminderData = ReminderFactory.createHealthReminder(
            userId, 
            stat.contact_id, 
            stat.contact_name, 
            stat.days_since
          );
          
          await reminderRepository.upsert(reminderData);
        }
      }
    } catch (e) {
      console.error('[HealthAlertService] Error:', e.message);
    }
  }
}

export default new HealthAlertService();
