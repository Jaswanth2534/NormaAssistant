/**
 * HealthStrategy (Pattern: Strategy)
 * Abstracts the logic for determining contact health status.
 */
class HealthStrategy {
  getStatus(daysSince) {
    throw new Error('getStatus must be implemented');
  }
}

/**
 * Standard stale detection logic
 */
export class DefaultHealthStrategy extends HealthStrategy {
  constructor(staleThreshold = 30) {
    super();
    this.staleThreshold = staleThreshold;
  }

  getStatus(daysSince) {
    if (daysSince === null) return 'new';
    return daysSince >= this.staleThreshold ? 'stale' : 'healthy';
  }

  isStale(daysSince) {
    return daysSince !== null && daysSince >= this.staleThreshold;
  }
}

/**
 * Strategy for close/inner circle contacts (shorter threshold)
 */
export class InnerCircleHealthStrategy extends HealthStrategy {
  constructor() {
    super();
    this.staleThreshold = 14; 
  }

  getStatus(daysSince) {
    if (daysSince === null) return 'new';
    return daysSince >= this.staleThreshold ? 'stale' : 'healthy';
  }
}
