# Project 3: Norma

## Task 1: Requirements and Subsystems

### 1.1 Functional Requirements
Norma is a context-aware relationship manager designed to automate the capture and organization of professional interactions. These functional requirements are implemented in our current system:

1.  **Native Authentication & Account Linking**: Implementation of a secure native signup/login system (JWT using Supabase Auth) with background linking of Google and Outlook accounts via OAuth 2.0.

2.  **Unified Contact Management**: Centralized CRUD operations for managing professional networks, supporting manual entry, bulk CSV uploads, and direct imports from linked OAuth providers.

3.  **Chronicled Interaction Timeline**: Aggregation of interaction data (emails, calendar events, and manual logs) into a single threaded chronological view for each contact.

4.  **Dual-Entry Log Interface**: Provides a specialized modal with two modes: a standard **Quick Log** for fast entry and an **Expert Log** (one-field thought dump) that uses AI to organize messy notes into structured summaries.

5.  **Dual-Provider AI Enrichment**: Automatically generates tags and summaries from interactions using a **Groq-Primary, Gemini-Fallback** strategy to ensure high-speed analysis and reliability.

6.  **Semantic Search & Chatbot Assistant**: A natural language search engine and conversational chatbot powered by `pgvector`, allowing users to query history and receive intelligent answers based on past interactions.

7.  **Automated Notification Engine**: A background service that tracks relationship health, providing customizable follow-up reminders and smart inactivity alerts to maintain network engagement.
---
### 1.2 Non-Functional Requirements
The architecture of Norma is governed by measurable quality and performance constraints:

*   **Performance (NFR-1)**: The system is expected to render interaction timelines instantly (under 10ms). Heavy database retrieval operations (allowing up to 5000ms latency) must run asynchronously in the background, ensuring a seamless experience where the UI never freezes.

*   **Maintainability (NFR-2)**: A service-oriented architecture characterized by decoupled modules (Auth, Contacts, Interactions, AI, Search) allowing for isolated testing.

*   **Security & Isolation (NFR-3)**: Implementation of strict relational isolation to guarantee **100% data separation** between user accounts, preventing any cross-tenant metadata leakage through deep SQL foreign key enforcement.

*   **Extensibility (NFR-4)**: The system architecture must seamlessly support future integrations with external platforms without requiring core schema modifications. Through a modular architecture, new event sources (e.g., Slack, HubSpot) can be connected without altering existing database models or logic.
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
    * **Functionality**: Uses a **background processing model** to automatically generate tags and summaries from interactions using a dual-provider AI strategy (Groq-Primary, Gemini-Fallback).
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

#### ADR 3: Dual-Provider AI Strategy for Reliable Enrichment
*   **Status**: Accepted
*   **Context**: Our system needs to handle a lot of interactions and every interaction requires an LLM for categorization and summary. Initially we started with **Google Gemini**, but its free-tier limits (20 requests per day and 5 per minute) were too low. We were hitting rate limits immediately during testing.
*   **Decision**: We moved to **Groq Cloud** as our primary AI provider but kept **Gemini** as a fallback.
*   **Rationale**: 
    - **High Throughput**: Groq Cloud gives higher rate limits (1000 requests per day), giving us enough requests for high-frequency syncing.
    - **Availability & Redundancy**: By keeping Gemini as a fallback, we implemented **fault tolerance**. If Groq fails, Gemini takes over making sure enrichment is always available.
*   **Consequences**: 
    - *Positive*: We have much higher sync throughput and high availability for AI tasks.
    - *Negative*: We need to maintain two different API integrations in our backend logic.

#### ADR 4: Asynchronous AI Enrichment (Background AI)
*   **Status**: Accepted
*   **Context**: AI takes few seconds to generate summaries and tags. If the user need to wait for the AI every time they saved a note, the website would feel slow.
*   **Decision**: So we decided to let AI do the work in the **background** while the user keeps using the app.
*   **Rationale**: 
    - **Instant Feedback**: The user sees a "Saved" message immediately, so they don't have to wait for the slow AI to finish before they can continue working.
    - **Improved Throughput**: Running AI in the background allows the server to handle multiple notes at once without getting stuck.
    - **System Independence**: This separates the "Save" action from the "AI" action. Even if the AI service is slow the user work is already saved in the database.
*   **Consequences**: 
    - *Positive*: The app feels fast and responsive.
    - *Negative*: There is a small delay (few seconds) before the AI summary and tags appear on the timeline.


## Task 3: Architectural Tactics and Patterns

### 3.1 Architectural Tactics
To satisfy the system's defined Non-Functional Requirements (NFRs), we employ the following architectural tactics (drawn from the structured categories in the lecture materials):

1. **Introduce Concurrency (Addresses NFR-1: Performance)**
   * **Explanation:** This tactic involves processing intensive tasks in parallel and asynchronously so that long-running operations do not block the active thread, ensuring high system throughput and responsiveness.
   * **Application in System:** Heavy operations like querying external OAuth providers (Google, Microsoft) and triggering AI completions (Groq/Gemini) run strictly asynchronously as background jobs. This prevents the significant external API latency (often 3000ms+) from blocking the frontend thread, ensuring instantaneous UI timeline rendering (under 10ms).

2. **Split Modules / Increase Cohesion (Addresses NFR-2: Maintainability)**
   * **Explanation:** This tactic enforces breaking down monolithic structures into smaller, highly cohesive, and loosely coupled modules, assigning distinct responsibilities to each component.
   * **Application in System:** The system architecture is explicitly divided into a decoupled Service-Oriented pattern (Auth, Contacts, Interactions, AI, Search). This isolation ensures that a bug or update in the AI module can be isolated, tested, and deployed completely independently without threatening core Contact logic.

3. **Limit Access / Restrict Privileges (Addresses NFR-3: Security & Isolation)**
   * **Explanation:** This tactic protects the system by restricting sensitive components and data segments exclusively to authorized actors, resisting potential vulnerabilities and isolating privileges.
   * **Application in System:** The system enforces strict multi-tenant access control directly at the API and database levels. Every incoming request must be authenticated via Supabase JWTs, and the backend explicitly injects the authenticated user_id into every SQL WHERE clause (e.g., WHERE user_id = authorization_subject). This completely blocks users from ever querying or mutating another user's contacts or interactions, enforcing 100% data access isolation.

4. **Use an Intermediary (Addresses NFR-4: Extensibility)**
   * **Explanation:** This tactic breaks direct hard-coded dependencies between components by inserting a translating intermediary entity, vastly reducing the cost of modification when integrating new structures in the future.
   * **Application in System:** To seamlessly support future integrations (e.g., Slack, HubSpot), backend adapter services serve as the intermediaries. They intuitively hide the structural diversities of any new provider API behind a unified interface so that existing database schemas and core logic never need to be altered.



### 3.2 Implementation Patterns
To guarantee flexibility, modularity, and clean code architecture, we integrated standard software design patterns into the system. Below are two primary patterns deployed within Norma's core engine:

#### 1. Strategy Pattern (Sync Engine)
**Role:** The system requires continuous data synchronization from fundamentally different APIs (Google REST vs. Microsoft Graph/OData). The Strategy pattern extracts the syncing logic into separate, interchangeable classes (`GoogleSyncStrategy` and `OutlookSyncStrategy`), conforming to a common interface. The core execution engine triggers the sync without needing to know the underlying structural complexities of either provider.


![stratergy-pattern](1.jpeg)

#### 2. Adapter Pattern (Provider Normalization)
**Role:** Different external OAuth providers return deeply disparate JSON object graphs (e.g., standard flat OData vs. deeply nested payload headers). The Adapter pattern securely acts as a bridge, transforming the provider-specific external data formats into a standard, unified `Interaction` context model defined locally by Norma.

![adapter-pattern](2.jpeg)


## Task 4: Architecture Analysis 

### 4.1.1 Comparative Analysis (Synchronous vs. Asynchronous)
We compared our final implemented architecture against an alternative sequential pattern to evaluate performance impacts on the user experience.

1.  **Approach 1: Synchronous "Sequential-Sync" Pattern**  
    In this approach, the system is designed to be blocking. It executes the external provider synchronization (Google/Outlook) first, verifies the results, and only then fetches and displays the final merged interactions to the user.
2.  **Approach 2: Asynchronous "Display-First" Pattern (Final Architecture)**  
    In this approach, the system is decoupled. It immediately retrieves and displays the existing history from the local database (Supabase) to provide instant feedback. The external synchronization is triggered as a background process that updates the UI only after completion.

---

### 4.1.2 NFR Quantification (Latency)

Using the recorded performance logs, we compared the **Latency (NFR-1)** across both architectural approaches:


- **Approach 1 (Sequential) Latency**: **≈ 4,107 – 5,668 ms**  
  *Observation*: The latency consistently remains above 4 seconds, with peaks beyond 5.5 seconds. This indicates that the system execution is largely **blocking**, where operations such as syncing, processing, and enrichment occur in sequence before completion. As a result, the total response time accumulates, leading to a noticeably delayed experience.


- **Approach 2 (Asynchronous) Latency**:  
  - **User-facing interactions**: **≈ 330 – 371 ms**  
  - **Backend processing (DB + computation)**: **≈ 909 – 983 ms**  
  - **Heavy sync operations**: **≈ 3,497 – 3,535 ms**

  *Observation*: The architecture separates immediate user-facing tasks from heavier background operations. Most user-triggered interactions complete within **~300–400 ms**, while backend processing remains under 1 second. Although sync operations still take ~3.5 seconds, they do not block the primary flow. This results in a significantly more responsive system.


**Summary**

The asynchronous approach reduces **perceived latency** from multi-second delays (~4–5.6s) to sub-second responsiveness (~300–400ms) for core interactions, while deferring heavier tasks to the background.

---

### 4.1.3 Trade-offs Involved
The architectural shift involved a critical trade-off between **Immediate Freshness** and **UI Responsiveness**:

*   **Trade-off**: In **Approach 1**, the primary goal was guarantee of data freshness, but this came at the cost of extreme latency and a "blocked" user interface. 
*   **Decision**: We chose **Approach 2** because in a CRM context, user responsiveness is the highest priority. By allowing the UI to render in 312ms using cached database results, we provide a superior experience. We accept a minor delay (1–2 seconds) for *newly* synced emails to appear in exchange for a system that never makes the user wait for external network calls to finish.

--- 

### 4.2.1 Architecture Comparison

**A. The Implemented Architecture (Dual-Provider Resilience Pattern)**
The current Norma backend avoids depending on just one system by using the **Adapter Pattern**. 
- **Primary Path**: AI categorization requests are routed to Groq Cloud (using the `gpt-oss-120b` alias / `llama-3.3-70b-versatile`). 
- **Fallback Path**: If Groq returns an HTTP 429 (Rate Limit) or HTTP 500, the `aiService` catches the error and automatically sends the request to Google AI Studio (`gemini-2.5-flash`).

**B. The Alternative (Single-Provider Monolith)**
In this approach, the system uses only one AI provider (for example, only Groq Cloud). 
- **Single Path**: All API requests go directly to Groq. There is no backup system.
- If Groq rejects a request (due to limits or errors), the backend throws an exception, and the data is not processed.

---

### 4.2.2 Quantitative Analysis of NFR

**1. Availability & Fault Tolerance (NFR-5)**
To quantify Availability under extreme conditions we created a high-load scenario where the system is sent with an OAuth sync push of **300 new interactions** simultaneously. 

*Known External Limitations:*
- **Groq Cloud On-Demand Tier**: Hard-capped at **12,000 Tokens Per Minute (TPM)**.
- **Google AI Studio (Gemini)**: Hard-capped at a strict **5 Requests Per Minute** for the specific `gemini-2.5-flash` endpoint on Free Tier.

**Alternative Architecture (Single-Provider: Groq Only)**
- The system dispatches 300 HTTP requests to Groq.
- First ~40 requests: Processed successfully (Status 200) until the 12,000 token limit is exhausted.
- Remaining 260 requests: Hard rejected by the API gateway with `Status 429 Too Many Requests`. The system throws unhandled exceptions and 260 interactions remain completely lost and are without any summaries.
- **Quantified Availability:** 40 / 300 successful transactions = **~13.3% Availability** during extreme load.

**Implemented Architecture (Dual-Provider Fallback)**
- The system dispatches 300 requests dynamically. Groq perfectly handles **62 requests**.
- The remaining requests were dynamically routed to the Gemini fallback Adapter.
- Gemini perfectly processes **5 requests**.
- However at precisely request #67, Gemini asl0 hits the Google strict limit and throws a fatal 429 error causing collapse of both the primary API and the backup API.
- **Quantified Availability:** 62 (Groq) + 5 (Gemini) = 67 successful transactions. **22.3% Availability**.

---

### 4.2.3 Deep-Dive Trade-off Analysis

The quantitative evaluation shows that the Dual-Provider Architecture increases the system's survival rate from 13.3% to 22.3% under high rate API requests. The dual-provider model introduces three significant trade-offs:

#### Trade-off 1: Delayed Cascading Failures vs. True Scalability
While the Adapter Pattern succesfully handles small number of requests (e.g. 45 interactions), our 300-interaction stress test proves it is only a temporary fix under heavy business load. The dual-provider architecture just *delays* inevitable crash by relying entirely on external Free/On-Demand Cloud APIs and not having a huge internal queue system. When both token limits are finally reached, the system fails in a chain reaction, causing unhandled exceptions for the last 218 queries.

#### Trade-off 2: The Severe Latency Tail (P99 Spikes)
When the single-provider strategy hits a limit, it crashes in `<50ms` and returns the error instantly. The dual-provider architecture, however, leads to a lot of network lag on overflow routing. When request #41 hits Groq, the backend waits for the 429 rejection HTTP handshake to finish (about 100ms), looks at the error, and then makes a whole new TCP/SSL connection to Google Gemini, which takes another 1,500ms to finish. Because of this, those 20 successful Gemini fallback requests have to deal with an significant double-latency penalty.

#### Trade-off 3: Output Inconsistency (Non-Deterministic Schemas)
A single provider guarantees that the style of the output will be the same. When Norma sends a lot of traffic to Groq and Gemini, it has problems with formatting. If you give Groq the same meeting note, it might make the summary: *"Talked about the hiring strategy and finances for Q3,"* while Gemini might say: * "The contact plans to hire new people for the budget for the third quarter."* Both are valid JSON, but the way the language is used changes randomly depending on which provider API intercepted the payload. This makes the interaction timeline feel a little broken.


### Individual Contributions

*   **Nikhil**: Native Authentication implementation, OAuth Account Linking, Contact CRUD, and Bulk CSV Import functionality.
*   **Varun**: Chronicled Interaction Timeline (Logbook View), Unified Interaction History, and the one-field Quick-Log interface.
*   **Akash**: Bio View dashboard, AI Enriched Interaction Timeline (Expert View), GitHub style activity heatmap.
*   **Manoj**: Automated Reminders, Relationship Health Monitoring,Recent Interaction Feed.
*   **Jaswanth**: RAG-based Chatbot assistant, Natural language querying.
*   

**Github Repo** : https://github.com/Nikhil8074/Norma-The-Assistant