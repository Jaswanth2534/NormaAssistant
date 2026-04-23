# Project 3: Norma

## Task 1: Requirements and Subsystems

### 1.1 Functional Requirements
Norma is a context-aware relationship manager designed to automate the capture and organization of professional interactions. The following functional requirements are implemented in the current system:

1.  **Native Authentication & Account Linking**: Implementation of a secure native signup/login system (JWT using Supabase Auth) with background linking of Google and Outlook accounts via OAuth 2.0.

2.  **Unified Contact Management**: Centralized CRUD operations for managing professional networks, supporting manual entry, bulk CSV uploads, and direct imports from linked OAuth providers.

3.  **Chronicled Interaction Timeline**: Aggregation of interaction data (emails, calendar events, and manual logs) into a single, threaded chronological view for each contact.

4.  **Dual-Entry Log Interface**: Provides a specialized modal with two modes: a standard **Quick Log** for fast entry and an **Expert Log** (one-field thought dump) that uses AI to organize messy notes into structured summaries.

5.  **Dual-Provider AI Enrichment**: Automatically generates tags and summaries from interactions using a **Groq-Primary, Gemini-Fallback** strategy to ensure high-speed analysis and reliability.

6.  **Semantic Search & Chatbot Assistant**: A natural language search engine and conversational chatbot powered by `pgvector`, allowing users to query history and receive intelligent answers based on past interactions.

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

---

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
    * **Functionality**: Implements a robust **Sync Engine** to aggregate data from multiple sources into a unified chronological timeline; supports dual-entry log modes and provides a **Context-Aware Chatbot** for querying interaction history.
    * **Key Components**: Interaction timeline, Sync Strategies, Quick Log interface, Expert Log interface, **Chatbot Interface**, pgvector integration.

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

### 2.1 Stakeholder Identification 

Stakeholder and their primary concerns and the architectural viewpoints used to address them:


| Stakeholder | Main Concerns | How the Architecture Solves It |
| :--- | :--- | :--- |
| **End Users** | Data privacy, automated syncing, and precise search retrieval via Chatbot. | **Functional View**: Uses AI to automatically tag notes and `pgvector` to find them using natural language via the Search Assistant. |
| **Developers** | Maintainability, extensibility, and decoupled integration logic.| **Modular View**: Uses a "swappable" design (Strategy Pattern) so new features can be added without breaking the core. |
| **Security Team** | Secure OAuth lifecycle handling and 100% data isolation.| **Security View**: Uses secure token rotation and strict database rules to keep every user's data completely separate. |
| **Infrastructure Lead** | Performance, scalability, and API cost optimization. | **Execution View**: Leverages high-speed direct DB connections and a dual-AI fallback strategy to optimize processing costs and maintain system availability. |

---

### 2.2 Major Design Decisions (ADRs)

#### ADR 1: Direct PostgreSQL Integration (No ORM)
*   **Status**: Accepted
*   **Context**: During our initial setup, we looked at a few different stacks like MERN and Next.js. We ultimately decided to work  on the **PERN stack**, but we had a discussion about whether or not to use an ORM like drizzle or Prisma.
*   **Decision**: We decided to bypass heavy ORMs and instead used the `postgres.js` driver to talk directly to our database.
*   **Rationale**: 
    - **Total Control**: We wanted full transparency over how our data is handled. By using direct SQL, we avoid the use of an ORM and know exactly what is happening in every query.
    - **Speed & Performance**: One of our main goals was a **sub-500ms** response time for the timeline. Bypassing an ORM's abstraction layer keeps the system lean and fast.
    - **Native Features**: We needed to use specialized PostgreSQL features like **pgvector** for our AI search and **JSONB** for our interaction metadata. Working with raw SQL makes using these native operators much easier than using an ORM.
*   **Consequences**: 
    - *Positive*: We have extremely fast queries and can easily use the latest Postgres features.
    - *Negative*: We have to manage our own SQL schemas and write our own migrations manually.



#### ADR 2: Supabase Authentication for Managed Account Linking
*   **Status**: Accepted
*   **Context**: We needed a secure way to handle user accounts and, more importantly, a reliable way to link external Google and Outlook identities to a single Norma profile for interaction syncing.
*   **Decision**: We chose to use **Supabase Auth** instead of implementing a manual JWT and OAuth flow from scratch.
*   **Rationale**: 
    - **Simplified Account Linking**: Supabase provides built-in support for linking multiple OAuth providers to a single user ID. This saved us from writing complex manual logic for merging identities across different platforms.
    - **Security & Maintenance**: By using a managed service, we don't have to manage low-level security details like password hashing, multi-factor authentication, or session management ourselves.
*   **Consequences**: 
    - *Positive*: We have a robust, secure auth system that handles multi-provider linking out of the box.
    - *Negative*: We are dependent on the Supabase ecosystem for auth, although our core data remains portable in standard PostgreSQL.
