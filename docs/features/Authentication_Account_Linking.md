# Authentication & Account Linking

This feature manages user identity, session persistence, and the secure linking of third-party providers (Google, Azure) for data synchronization.

## Feature Overview
- **Primary Auth**: Uses Supabase Authentication for secure email/password.
- **Multi-Provider Linking**: Allows users to link multiple external accounts (Gmail, Outlook) to a single primary account.
- **Data Sync Persistence**: Permanently stores OAuth access and refresh tokens to enable background data fetching without repeated user consent.

## Technical Workflow

### 1. Token Capture & Initialization
The system captures OAuth credentials during the redirect callback after a user links an account. 
- **Frontend**: The `useAuth` hook identifies the provider type and captures the `provider_token` and `provider_refresh_token` from the Supabase session.
- **Storage**: Tokens are sent to the backend `/api/users/sync-tokens` endpoint for persistence.

### 2. Token Lifecycle Management
To ensure continuous access, the system implements a background rotation mechanism.
- **Monitoring**: Backend API calls through `ProviderService` check for `401 Unauthorized` responses.
- **Rotation**: If a token is expired, `TokenService` automatically exchanges the stored refresh token for a new access token.

---

## Design Patterns

### Strategy Pattern
- **Implementation**: [AuthStrategies.js]
- **Description**: Encapsulates provider-specific OAuth configurations (scopes, prompts) and contact-fetching logic into polymorphic classes.

### Factory Pattern
- **Implementation**: `AuthStrategyFactory` in [AuthStrategies.js]
- **Description**: Instantiates the correct `AuthStrategy` based on a string identifier (e.g., 'google', 'azure').

### Controller Pattern (Pure Fabrication)
- **Implementation**: `useAuth` hook in [useAuth.js] and `UserService` in [userService.js].
- **Description**: Orchestrates the sync flow between the UI, Supabase, and the internal database.

### Adapter Pattern
- **Implementation**: [providerService.js]
- **Description**: Adapts disparate external data formats (Gmail threads, Outlook messages) into a unified internal `Interaction` schema.

#### Pattern Architecture (UML)
```mermaid
classDiagram
    class AuthStrategy {
        <<interface>>
        +getOptions()
        +fetchContacts(userId)
    }
    class GoogleAuthStrategy {
        +getOptions()
        +fetchContacts(userId)
    }
    class AzureAuthStrategy {
        +getOptions()
        +fetchContacts(userId)
    }
    class AuthStrategyFactory {
        +getStrategy(provider)
    }
    AuthStrategy <|-- GoogleAuthStrategy
    AuthStrategy <|-- AzureAuthStrategy
    AuthStrategyFactory ..> AuthStrategy : creates
```

---

## Component Architecture

### Frontend
- [useAuth.js]: Central auth hook for session and linking management.
- [AuthStrategies.js]: Provider-specific logic.
- [Settings.jsx]: UI for linking/unlinking accounts.

### Backend
- [users.js]: Token sync and profile routes.
- [userService.js]: Core business logic for user management.
- [tokenService.js]: OAuth token refresh logic.
