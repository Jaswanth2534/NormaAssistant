# Key Design Patterns: Auth & Account Linking

The architecture of the Authentication and Account Linking features is defined by these three core design patterns:

### 1. Strategy Pattern
Encapsulates provider-specific logic (e.g., Google vs. Azure) into separate classes. This allows the system to handle different OAuth requirements (like specific scopes) without adding complex conditional logic to the UI.

### 2. Controller Pattern (Pure Fabrication)
Centralizes coordination logic within the `useAuth` hook (frontend) and `UserService` (backend). These components act as mediators that manage the flow of data between the user interface and the underlying services.

### 3. Factory Pattern
Responsible for instantiating the correct authentication strategy based on the provider string. This decouples the selection logic from the usage, making it easy to add new providers by simply registering a new strategy in the factory.

### 4. Command Pattern (Behavioral)
Unlike simple method calls, we have encapsulated all contact operations into standalone Command objects (`AddContactCommand`, `UpdateContactCommand`, etc.). These commands are executed through a central `CommandInvoker`. 
- **Benefits**: This provides a pure "Command" architecture as defined by GOF, allowing for operation logging, undo/redo support, and a higher level of orchestration in `ContactService.js`.

---

## Pattern Architecture (UML)

```mermaid
flowchart TB
    subgraph Frontend ["Frontend Logic"]
        View["React View (Contacts, Settings)"]
        useAuth["useAuth (Controller/Mediator)"]
        Factory["AuthStrategyFactory (Factory)"]
        Strategy["AuthStrategy (Strategy)"]
        
        View --> useAuth
        useAuth --> Factory
        Factory --> Strategy
    end

    subgraph Backend ["Backend Infrastructure (Command Pattern)"]
        Router["Express Router"]
        Service["ContactService"]
        Invoker["CommandInvoker"]
        AddCmd["AddContactCommand"]
        UpdCmd["UpdateContactCommand"]
        DelCmd["DeleteContactCommand"]
        DB[(PostgreSQL)]

        Router --> Service
        Service --> Invoker
        Invoker --> AddCmd
        Invoker --> UpdCmd
        Invoker --> DelCmd
        AddCmd & UpdCmd & DelCmd --> DB
    end

    useAuth -- API Request --> Router
```
