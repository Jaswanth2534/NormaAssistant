/**
 * AuthStrategies (Pattern: Strategy / Polymorphism / Open-Closed)
 * Encapsulates provider-specific logic for account linking.
 */

class AuthStrategy {
  getOptions() {
    return {
      redirectTo: window.location.origin + '/settings', // Redirect back to dashboard
      skipBrowserRedirect: false
    };
  }

  async fetchContacts(token) {
    throw new Error('fetchContacts not implemented');
  }
}

/**
 * Custom error for unauthorized/expired sessions
 */
export class TokenExpiredError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TokenExpiredError';
    this.status = 401;
  }
}

class GoogleAuthStrategy extends AuthStrategy {
  getOptions() {
    return {
      ...super.getOptions(),
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
        scope: 'openid profile email https://www.googleapis.com/auth/contacts.readonly https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.readonly'
      }
    };
  }

  async fetchContacts(userId) {
    if (!userId) {
      throw new Error('User ID required for fetching contacts');
    }

    try {
      console.log(`Fetching Google contacts via backend proxy for user: ${userId}`);
      const response = await fetch(`http://localhost:5000/api/provider/google/contacts?user_id=${userId}`);
      
      if (!response.ok) {
        const data = await response.json();
        if (data.refresh_required) {
          throw new TokenExpiredError('Backend refresh keys missing. Please ask Admin to check .env');
        }
        throw new Error(data.error || `Proxy error: ${response.status}`);
      }
      
      const data = await response.json();
      return data.contacts || [];
    } catch (error) {
      console.error('Error fetching Google contacts via proxy:', error);
      throw error;
    }
  }
}

class AzureAuthStrategy extends AuthStrategy {
  getOptions() {
    return {
      ...super.getOptions(),
      queryParams: {
        prompt: 'select_account',
        scope: 'openid profile email offline_access https://graph.microsoft.com/Contacts.Read https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Calendars.Read'
      }
    };
  }

  async fetchContacts(userId) {
    if (!userId) {
      throw new Error('User ID required for fetching contacts');
    }

    try {
      console.log(`Fetching Outlook contacts via backend proxy for user: ${userId}`);
      const response = await fetch(`http://localhost:5000/api/provider/azure/contacts?user_id=${userId}`);

      if (!response.ok) {
        const data = await response.json();
        if (data.refresh_required) {
          throw new TokenExpiredError('Backend refresh keys missing. Please ask Admin to check .env');
        }
        throw new Error(data.error || `Proxy error: ${response.status}`);
      }

      const data = await response.json();
      return data.contacts || [];
    } catch (error) {
      console.error('Error fetching Outlook contacts via proxy:', error);
      throw error;
    }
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
