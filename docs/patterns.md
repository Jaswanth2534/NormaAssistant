# Key Design Patterns: Auth & Account Linking

The architecture of the Authentication and Account Linking features is defined by these three core design patterns:

### 1. Strategy Pattern
Encapsulates provider-specific logic (e.g., Google vs. Azure) into separate classes. This allows the system to handle different OAuth requirements (like specific scopes) without adding complex conditional logic to the UI.

### 2. Controller Pattern (Pure Fabrication)
Centralizes coordination logic within the `useAuth` hook (frontend) and `UserService` (backend). These components act as mediators that manage the flow of data between the user interface and the underlying services.

### 3. Factory Pattern
Responsible for instantiating the correct authentication strategy based on the provider string. This decouples the selection logic from the usage, making it easy to add new providers by simply registering a new strategy in the factory.

---

## Pattern Architecture (UML)

```mermaid
classDiagram
    direction LR

    %% Frontend
    class AuthView["Auth.jsx / Settings.jsx"]
    class useAuth["useAuth (Controller)"]
    class AuthStrategyFactory["AuthStrategyFactory (Factory)"]
    class AuthStrategy["AuthStrategy (Strategy)"]
    
    AuthView ..> useAuth : calls
    useAuth ..> AuthStrategyFactory : requests strategy
    AuthStrategyFactory ..> AuthStrategy : creates
    AuthStrategy <|-- GoogleStrategy
    AuthStrategy <|-- AzureStrategy

    %% Backend
    class UserRoute["users.js (Router)"]
    class UserService["UserService (Controller)"]

    useAuth ..> UserRoute : fetch API
    UserRoute --> UserService : delegates
```
