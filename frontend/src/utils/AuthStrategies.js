/**
 * AuthStrategies (Pattern: Strategy / Polymorphism / Open-Closed)
 * Encapsulates provider-specific logic for account linking.
 */

class AuthStrategy {
  getOptions() {
    return {
      redirectTo: window.location.origin + '/dashboard'
    };
  }
}

class GoogleAuthStrategy extends AuthStrategy {
  // Uses default options for now
}

class AzureAuthStrategy extends AuthStrategy {
  getOptions() {
    return {
      ...super.getOptions(),
      scopes: 'openid profile email User.Read'
    };
  }
}

/**
 * StrategyFactory (Pattern: Factory)
 * Responsible for creating the appropriate strategy object.
 */
class AuthStrategyFactory {
  getStrategy(provider) {
    switch (provider) {
      case 'google':
        return new GoogleAuthStrategy();
      case 'azure':
        return new AzureAuthStrategy();
      default:
        return new AuthStrategy();
    }
  }
}

export const authStrategyFactory = new AuthStrategyFactory();
