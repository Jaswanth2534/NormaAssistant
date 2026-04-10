import 'dotenv/config';

/**
 * TokenService
 * Handles the logic for refreshing OAuth tokens using provider-specific endpoints.
 */
class TokenService {
  /**
   * Refreshes a Google access token using the refresh_token.
   */
  async refreshGoogleToken(refreshToken) {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET missing in backend .env');
    }

    if (!refreshToken) {
      throw new Error('No refresh token provided for Google');
    }

    try {
      console.log(`Refreshing Google access token... (Refresh token length: ${refreshToken?.length || 0}, Start: ${refreshToken?.substring(0, 5)}...)`);
      const params = new URLSearchParams();
      params.append('client_id', clientId);
      params.append('client_secret', clientSecret);
      params.append('refresh_token', refreshToken);
      params.append('grant_type', 'refresh_token');

      const response = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });

      const data = await response.json();
      if (!response.ok) {
        console.error('Google Token Refresh Error Details:', {
          status: response.status,
          error: data.error,
          description: data.error_description
        });
        throw new Error(data.error_description || data.error || 'Failed to refresh Google token');
      }

      return {
        accessToken: data.access_token,
        expiresIn: data.expires_in,
        refreshToken: data.refresh_token, // Support rotation
      };
    } catch (error) {
      console.error('Error in refreshGoogleToken:', error);
      throw error;
    }
  }

  /**
   * Refreshes an Outlook (Azure/Microsoft) access token.
   */
  async refreshOutlookToken(refreshToken) {
    const clientId = process.env.AZURE_CLIENT_ID;
    const clientSecret = process.env.AZURE_CLIENT_SECRET;

    if (!clientId || !clientSecret) {
      throw new Error('AZURE_CLIENT_ID or AZURE_CLIENT_SECRET missing in backend .env');
    }

    if (!refreshToken) {
      throw new Error('No refresh token provided for Outlook');
    }

    try {
      console.log(`Refreshing Outlook access token... (Refresh token length: ${refreshToken?.length || 0}, Start: ${refreshToken?.substring(0, 5)}...)`);
      const params = new URLSearchParams();
      params.append('client_id', clientId);
      params.append('client_secret', clientSecret);
      params.append('refresh_token', refreshToken);
      params.append('grant_type', 'refresh_token');

      const response = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });

      const data = await response.json();
      if (!response.ok) {
        console.error('Outlook Token Refresh Error:', data);
        throw new Error(data.error_description || data.error || 'Failed to refresh Outlook token');
      }

      return {
        accessToken: data.access_token,
        expiresIn: data.expires_in,
        refreshToken: data.refresh_token, // Support rotation
      };
    } catch (error) {
      console.error('Error in refreshOutlookToken:', error);
      throw error;
    }
  }
}

export default new TokenService();
