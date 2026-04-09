/**
 * AuthStrategies (Pattern: Strategy / Polymorphism / Open-Closed)
 * Encapsulates provider-specific logic for account linking.
 */

class AuthStrategy {
  getOptions() {
    return {
      redirectTo: window.location.origin + '/dashboard', // Redirect back to dashboard
      skipBrowserRedirect: false
    };
  }

  async fetchContacts(token) {
    throw new Error('fetchContacts not implemented');
  }
}

class GoogleAuthStrategy extends AuthStrategy {
  getOptions() {
    return {
      ...super.getOptions(),
      queryParams: {
        access_type: 'offline',
        prompt: 'consent',
        scope: 'openid profile email https://www.googleapis.com/auth/contacts.readonly'
      }
    };
  }

  async fetchContacts(token) {
    if (!token) {
      console.warn(`No token provided for Google contacts fetch. Falling back to mocks.`);
      return [
        { id: 'g-mock-1', name: 'Demo: Google Contact', email: 'demo-google@gmail.com', provider: 'google' },
      ];
    }

    try {
      console.log('Fetching Google contacts with token:', token.substring(0, 10) + '...');
      const response = await fetch('https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        const errorBody = await response.text();
        console.error('Google API Error Response:', errorBody);
        throw new Error(`Google API error: ${response.status}`);
      }
      
      const data = await response.json();
      return (data.connections || []).map(person => ({
        id: person.resourceName,
        name: person.names?.[0]?.displayName || 'Unknown Name',
        email: person.emailAddresses?.[0]?.value || 'No Email',
        provider: 'google'
      }));
    } catch (error) {
      console.error('Error fetching Google contacts:', error);
      throw error;
    }
  }
}

class AzureAuthStrategy extends AuthStrategy {
  getOptions() {
    return {
      ...super.getOptions(),
      queryParams: {
        prompt: 'consent',
        scope: 'openid profile email https://graph.microsoft.com/Contacts.Read'
      }
    };
  }

  async fetchContacts(token) {
    if (!token) {
      console.warn(`No token provided for Azure contacts fetch. Falling back to mocks.`);
      return [
        { id: 'a-mock-1', name: 'Demo: Azure Contact', email: 'demo-azure@outlook.com', provider: 'azure' },
      ];
    }

    try {
      const response = await fetch('https://graph.microsoft.com/v1.0/me/contacts', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) throw new Error(`Azure API error: ${response.statusText}`);

      const data = await response.json();
      return (data.value || []).map(contact => ({
        id: contact.id,
        name: contact.displayName || 'Unknown Name',
        email: contact.emailAddresses?.[0]?.address || 'No Email',
        provider: 'azure'
      }));
    } catch (error) {
      console.error('Error fetching Azure contacts:', error);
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
