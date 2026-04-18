# Nexus Architecture Overview

Nexus is built as a modular PERN-stack (PostgreSQL, Express, React, Node) application, designed for secure data ingestion and intelligent context management.

## System Components

### 1. Frontend (React + Vite)
- **Role**: High-fidelity user interface for relationship management.
- **Key Modules**:
    - `BioView`: Centrally manages the interaction timeline and contact details.
    - `useAuth`: A custom hook acting as a **Mediator/Controller** to coordinate state between OAuth providers and the local session.

### 2. Backend API (Node.js + Express)
- **Role**: Business logic runner, authentication gatekeeper, and external API integrator.
- **Service Layer**:
    - `InteractionService`: Orchestrates the sync, threading, and retrieval of interactions.
    - `ProviderService`: Acts as an **Adapter** between the app and external APIs (Google/Microsoft).
    - `TokenService`: Securely manages OAuth token rotation and storage.

### 3. Database Layer (PostgreSQL)
- **Role**: Relational storage with a focus on data integrity and search performance.
- **Logic**: No ORM is used; `postgres.js` provides raw, high-performance SQL control.
- **Integrity**: Implements strict `ON DELETE CASCADE` constraints between Users -> Contacts -> Interactions.

## Data Flow: Sync & Timeline
1. **Trigger**: User hits "Sync Now" or visits a Contact Bio.
2. **Strategy Selection**: `SyncStrategyFactory` determines the provider (Google, Outlook, or both).
3. **Execution**: `SyncCommand` executes the provider-specific `SyncStrategy`.
4. **Ingestion**: `ProviderService` fetches raw data and `InteractionRepository` upserts it into the DB.
5. **Processing Chain**: Before reaching the UI, raw interactions pass through a **Chain of Responsibility**:
    - `ThreadingFilter`: Groups emails into threads.
    - `SanitizeFilter`: Cleans content and boilerplate.
    - `DeduplicateFilter`: Removes ID-based duplicates.
6. **Result**: A structured, threaded timeline is rendered in the frontend.
