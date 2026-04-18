# Features 3 & 4: Interaction Timeline & Sync Engine

This document provides a technical deep-dive into the implementation of the **Interaction Timeline** (Feature 3) and **Quick-Log Interface** (Feature 4). It explains the architectural choices, data extraction processes, and the detailed rationale behind the design patterns used.

## 1. Technical Decisions & Rationale

### Syncing Depth & Depth
- **Decisions**: 
    - **Initial Sync**: Fetches the **latest 50** messages/events.
    - **Recurring Sync**: Fetches the **latest 20** items.
- **Rationale**: This balances user experience with platform stability. 50 items provide enough history for a "cold start," while limiting recurring syncs to 20 prevents hitting API rate limits (like Microsoft’s "unusual activity" block) even if the user has a massive inbox.

### Conversation Threading
- **Decision**: Use native provider identifiers (`thread_id` for Gmail, `conversation_id` for Outlook) as the primary grouping key.
- **Rationale**: This ensures 100% accuracy in grouping replies. By stripping "Re:" and "Reply:" prefixes, we ensure that a single conversation thread has one clean subject line across all messages.

### Extraction Process
- **Gmail**: Uses the `q` parameter with exact email matching (e.g., `"user@example.com"`) to filter out name-only matches and newsletters.
- **Outlook**: Uses OData `$filter` queries on the `/messages` and `/calendar/events` endpoints.
- **Calendar Logic**: We extract events where the contact's email is an attendee, correctly identifying scheduled meetings and invitations that aren't captured in plain email logs.

---

## 2. Design Patterns: Implementation & Rationale

We used **four major patterns** (along with secondary ones) to ensure this system is modular, scalable, and easy to maintain.

### 1. Strategy Pattern
- **Location**: `InteractionService.js` (`GoogleSyncStrategy`, `OutlookSyncStrategy`).
- **Rationale**: Syncing logic differs wildly between Google (REST) and Microsoft (Graph/OData). The Strategy pattern allows the `SyncCommand` to perform a "sync" without knowing the specific API intricacies of either provider.
- **Benefit**: We can add new providers (e.g., Slack, HubSpot) by simply adding a new Strategy class without changing the core engine.

### 2. Adapter Pattern
- **Location**: `ProviderService.js`.
- **Rationale**: External APIs return data in completely different formats (e.g., Gmail’s nested `payload.headers` vs Outlook’s flat JSON). The Adapter pattern normalizes these disparate JSON objects into a unified `Interaction` model.
- **Benefit**: The database and frontend never deal with "raw" API data; they only see clean, normalized Norma interactions.

### 3. Command Pattern (Behavioral)
- **Location**: `InteractionService.js` (`SyncCommand`).
- **Rationale**: Syncing is a "heavy" operation that requires orchestration (triggering, executing, and handling errors). Encapsulating the sync as a Command object makes the process formal and independent of the Sync Service.
- **Benefit**: This allows us to easily log sync history, implement retries, or run syncs in the background without coupling them to a specific UI event.

### 4. Chain of Responsibility Pattern
- **Location**: `InteractionService.getInteractions` (Pipeline: `ThreadingFilter` -> `SanitizeFilter` -> `DeduplicateFilter`).
- **Rationale**: Before being saved, an interaction needs multiple processing steps. Using a pipeline of filters allows each filter to do one thing well (Single Responsibility Principle).
- **Benefit**: If we want to add an AI-based "Summarization Filter" later, we just plug it into the chain without rewriting the existing threading or sanitization logic.

### 5. Factory Pattern
- **Location**: `InteractionService.js` (`SyncStrategyFactory`).
- **Rationale**: The Sync Engine needs to instantiate different Strategy classes based on the contact's email domain or linked status. The Factory Pattern centralizes this "creation logic" so that the `InteractionService` remains agnostic of the underlying classes.
- **Specific Implementation**: In our system, the `SyncStrategyFactory` determines whether to provide a `GoogleSyncStrategy` or `OutlookSyncStrategy`. This is critical for **Manual Contacts** where the factory is used to sequentially retrieve strategies for both providers during a "Dual Sync" operation.
- **Benefit**: It simplifies the `InteractionService` code significantly—instead of large `if/else` blocks to create objects, it simply calls `factory.getStrategy(provider)`.

---

## 3. Manual Log & Extraction Flow
For Feature 4 (Quick-Log), the process is streamlined to remove friction:
1. **Entry**: User submits a note via the UI.
2. **Persistence**: The API uses the `interactions.create()` method in the Repository.
3. **Threading**: Manual entries bypass the sync threading logic but are immediately indexed by `contact_id`.
4. **Cleanup**: Because of the `ON DELETE CASCADE` constraint on `contact_id`, deleting a contact automatically wipes all manual logs, keeping the database lean.
