import { EventEmitter } from 'events';

/**
 * EventBus (Pattern: Observer)
 * Centralized messaging hub for different services to react to data changes.
 */
class EventBus extends EventEmitter {
  constructor() {
    super();
    this.EVENTS = {
      INTERACTION_CREATED: 'INTERACTION_CREATED',
      REMINDER_CREATED: 'REMINDER_CREATED',
      HEALTH_STATUS_CHANGED: 'HEALTH_STATUS_CHANGED'
    };
  }
}

const eventBus = new EventBus();
export default eventBus;
