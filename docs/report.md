# Project 3: Norma

## Task 1: Requirements and Subsystems

### 1.1 Functional Requirements
Norma is a context-aware relationship manager designed to automate the capture and organization of professional interactions. The following functional requirements are implemented in the current system:

1.  **Native Authentication & Account Linking**: Implementation of a secure native signup/login system (JWT using Supabase Auth) with background linking of Google and Outlook accounts via OAuth 2.0.

2.  **Unified Contact Management**: Centralized CRUD operations for managing professional networks, supporting manual entry, bulk CSV uploads, and direct imports from linked OAuth providers.

3.  **Chronicled Interaction Timeline**: Aggregation of interaction data (emails, calendar events, and manual logs) into a single, threaded chronological view for each contact.

4.  **Dual-Entry Log Interface**: Provides a specialized modal with two modes: a standard **Quick Log** for fast entry and an **Expert Log** (one-field thought dump) that uses AI to organize messy notes into structured summaries.

5.  **Dual-Provider AI Enrichment**: Automatically generates tags and summaries from interactions using a **Groq-Primary, Gemini-Fallback** strategy to ensure high-speed analysis and reliability.

6.  **Semantic Search & Answer Assistant**: A natural language search engine powered by `pgvector`, allowing users to query their history using conversational English (e.g., "Find my budget talk in March").

7.  **Automated Notification Engine**: A background service that tracks relationship health, providing customizable follow-up reminders and smart inactivity alerts to maintain network engagement.
---
### 1.2 Non-Functional Requirements
The architecture of Norma is governed by measurable quality and performance constraints:

*   **Performance (NFR-1)**: The system must achieve a **sub-500ms response time** for rendering threaded interaction timelines with up to 100 records, ensuring a high-fidelity user experience.

*   **Maintainability & Modularity (NFR-2)**: A service-oriented architecture characterized by decoupled modules (Auth, Ingestion, AI, Search) allowing for isolated testing and future provider expansion.

*   **Security & Isolation (NFR-3)**: Implementation of strict relational isolation to guarantee **100% data separation** between user accounts, preventing any cross-tenant metadata leakage through deep SQL foreign key enforcement.
---
### 1.3 Architecturally Significant Requirements
The following requirements drove specific architectural design decisions:

*   **1: Data Normalization**: The requirement to unify Gmail, Outlook, and manual notes driven the adoption of the **Adapter Pattern** to transform diverse JSON structures into a standard Norma interaction model.
  
*   **2: UI Responsiveness**: To prevent slow external AI or API syncs from blocking the frontend, the architecture requires all heavy processing to be **Asynchronous** (using the **Observer** and **Command patterns**).

*   **3: Context-Aware Retrieval**: The need for semantic searching required the integration of **Vectorized Storage** directly within the relational database layer, rather than utilizing a separate keyword-only index.

### 1.4 Subsystem Overview

*  **1. Identity and Security Subsystem**
    * **Role**: Manages user authentication, session management, and secure account linking.
    * **Functionality**: Implements JWT-based native authentication, Google and Outlook OAuth strategies for account linking, and secure token rotation for background synchronization.
    * **Key Components**: Supabase Auth, Passport.js, OAuth 2.0 strategies.

*  **2. Contact Management Subsystem**
    * **Role**: Handles all operations related to managing user contacts and their information.
    * **Functionality**: Provides CRUD operations for contacts, bulk CSV import, and direct imports from linked OAuth providers.
    * **Key Components**: Contact CRUD API, CSV parsing, OAuth provider integration.

*  **3. Interaction Management Subsystem**
    * **Role**: Manages the logging, retrieval, and organization of user interactions.
    * **Functionality**: Implements a robust **Sync Engine** to aggregate data from multiple sources (emails, calendar events, manual logs) into a unified chronological timeline; supports dual-entry log modes and provide semantic search capabilities.
    * **Key Components**: Interaction timeline, Sync Strategies, Quick Log interface, Expert Log interface, semantic search engine, pgvector integration.

*  **4. AI Enrichment Subsystem**
    * **Role**: Automates the categorization and enrichment of interaction data using AI.
    * **Functionality**: Uses a **fire-and-forget background processing model** to automatically generate tags and summaries from interactions using a dual-provider AI strategy (Groq-Primary, Gemini-Fallback).
    * **Key Components**: AI SDK integration, Groq API, Gemini API, tag generation, summary generation.

*  **5. Notification Management Subsystem**
    * **Role**: Manages automated notifications and reminders to maintain user engagement.
    * **Functionality**: Tracks relationship health, provides customizable follow-up reminders, and sends smart inactivity alerts to prompt re-engagement with contacts.
    * **Key Components**: Background job processing, notification scheduling, inactivity detection.
  
---
---

## Task 2:  Architecture Framework