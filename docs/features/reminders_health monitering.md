# Reminders, Relationship Health Monitoring & Interaction Feed

This document provides a technical deep-dive into the implementation of the **Automated Reminders** (Feature 5), **Relationship Health Tracking** (Feature 6), and the **Recent Interactions Feed** (Feature 7). It explains the architectural choices, business logic, and the detailed rationale behind the design patterns used.

## 1. Technical Decisions & Rationale

### Automations & Reminders
- **Decisions**: 
    - Support multiple notification types: Manual (user-set), Health (system-generated based on staleness), and Calendar (upcoming events).
    - Create a unified `reminders` table to store all actionable notifications.
- **Rationale**: Contacts require varied touchpoints. Routing all notification types into a standardized data model simplifies the UI presentation and ensures users have a single "source of truth" for their pending daily action items.

### Relationship Health Threshold Rules
- **Decisions**: 
    - Initially enforce a global 30-day inactivity limit to categorize a relationship as "Stale" vs. "Healthy".
- **Rationale**: A fixed, system-wide threshold reduces initial configuration friction. Encapsulating this value allows us to effortlessly introduce per-contact or per-tier custom thresholds (e.g., VIPs = 7 days) in future iterations without breaking the application logic.

### Live Feed & Recalculations
- **Decisions**: 
    - Fetch strictly the 5 most recent activities for the dashboard widgets.
    - Asynchronously update the feed and health status only when specific events occur.
- **Rationale**: Limiting to 5 interactions keeps the application lightweight and the UI uncluttered. Event-driven updates prevent expensive database re-queries, ensuring the dashboard remains highly performant even as contact networks scale.

---

## 2. Design Patterns: Implementation & Rationale

We successfully integrated **three major patterns** into the core engine to ensure these features are scalable, maintainable, and highly responsive.

### 1. Factory Pattern 
- **Location**: `reminderService.js` (`ReminderFactory`).
- **Rationale**: The system utilizes multiple distinct types of reminders. Manually assembling object literals for each type scatters structural logic and increases the risk of schema mismatches.
- **Specific Implementation**: `ReminderFactory` provides uniform instantiation mapping. It guarantees that any created reminder exactly matches the required payload (like due dates, metadata, and status flags).
- **Benefit**: Extending the system with new notification types (e.g., Birthdays, Contract Renewals) requires adding only a single definition in the Factory, leaving the broader Service and Controller completely untouched.

### 2. Strategy Pattern
- **Location**: `interactionService.js` (`FixedThresholdStrategy`, `HealthCategorizationStrategy`).
- **Rationale**: The rules dictating a contact’s health status are prone to change. Embedding a strict "if days > 30" constraint into the core service creates rigidity.
- **Specific Implementation**: We encapsulated the 30-day rule into an isolated evaluation class. The interaction logic simply delegates the health query, and the active strategy processes the timestamps to return a computed status.
- **Benefit**: As the platform matures, we can seamlessly inject different Strategy instances (like a dynamic, machine-learning-driven threshold) on a per-contact basis without refactoring the core data-extraction logic.

### 3. Observer Pattern (Event-Driven Architecture)
- **Location**: `interactionObserver.js` (`InteractionEventBus`).
- **Rationale**: Recording an interaction requires cascading updates: updating contact sync timestamps, evaluating health states, and refreshing dashboard feed queues. Synchronously coupling these operations inflates API response times.
- **Specific Implementation**: Rather than directly calling these downstream services, the primary Interaction Service broadcasts a simple `InteractionLogged` event. Subscribed listeners (such as `HealthMonitor` and `FeedManager`) act on this broadcast independently.
- **Benefit**: This strictly enforces the Single Responsibility Principle. The core service acts purely as a rapid logger, while asynchronous observers handle their respective secondary mutations, yielding a faster and more fault-tolerant architecture.
