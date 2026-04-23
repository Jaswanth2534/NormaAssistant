# Contact Management

Handles manual contact operations, bulk imports, and long-term relationship maintenance.

## Feature Overview
- **Centralized CRM**: A unified repository for all professional and personal contacts.
- **Bulk Onboarding**: Supports importing contacts from CSV files and directly from linked accounts (Google/Outlook).

## Technical Workflow

### 1. Contact Creation & Ingestion
Contacts enter the system through three main channels:
- **Manual Entry**: Users add contacts via a form which triggers a strictly validated Command sequence.
- **OAuth Sync**: The `ProviderService` fetches contact lists from Google or Outlook, which are then bulk-imported.
- **CSV Import**: Client-side parsing of CSV files followed by a bulk database insert.

### 2. Contact Lifecycle & Operations
All modifications to contacts follow the Command Pattern to ensure consistency and auditability.
- **Execution**: The `ContactService` creates detailed Command objects (e.g., `UpdateContactCommand`).
- **Authorization**: Every operation verifies that the `user_id` of the contact matches the authenticated user's ID.

---

## Design Patterns

### Command Pattern
- **Implementation**: [contactCommands.js] and [contactService.js]
- **Description**: Encapsulates contact actions (Add, Update, Delete) as standalone objects. This separates the request for an operation from its execution logic.

### Command Invoker
- **Implementation**: `CommandInvoker` in [contactCommands.js]
- **Description**: A central component responsible for triggering command execution and logging operations.

#### Pattern Architecture (UML)
```mermaid
classDiagram
    class Command {
        <<interface>>
        +execute()*
    }
    class AddContactCommand {
        -contactService
        +execute()
    }
    class UpdateContactCommand {
        -contactService
        +execute()
    }
    class DeleteContactCommand {
        -contactService
        +execute()
    }
    class CommandInvoker {
        +executeCommand(command)
    }
    class ContactService {
        -invoker
        +addManualContact()
        +updateContact()
    }
    Command <|-- AddContactCommand
    Command <|-- UpdateContactCommand
    Command <|-- DeleteContactCommand
    CommandInvoker o-- Command
    ContactService --> CommandInvoker
    ContactService --> Command : creates
```

---

## Component Architecture

### Frontend
- [Contacts.jsx]: Main list view and management interface.
- [AddContactModal.jsx]: Manual entry form.
- [ImportModal.jsx]: OAuth provider import controller.
- [CSVImportModal.jsx]: Local file import logic.

### Backend
- [contacts.js]: API endpoints for contact operations.
- [contactService.js]: Service layer coordinating commands and repositories.
- [contactCommands.js]: Concrete command implementations.
- [contactRepository.js]: Direct database interaction layer.
