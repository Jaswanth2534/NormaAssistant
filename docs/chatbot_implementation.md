# Norma Chatbot Feature Implementation

This document provides a comprehensive overview of how the Chatbot feature is implemented within the **Norma** personal assistant application. It covers both the frontend user interface and the sophisticated backend AI and semantic database architecture.

## High-Level Architecture Overview

The Chatbot is built around **Semantic Search (RAG - Retrieval-Augmented Generation)**. Rather than relying on simple keyword matching, it leverages machine learning to "understand" the meaning behind user interactions and queries. 

The architecture implements two classic software design patterns:
1. **Strategy Pattern** (for querying data).
2. **Adapter Pattern** (for interfacing with multiple LLM providers).

---

## 1. Frontend Implementation (`Chatbot.jsx`)

The feature is exposed through a React component (`frontend/src/components/Chatbot.jsx`) which acts as the user's conversational gateway.

### Key Components:
- **Conversation State Management:** Message history is maintained in React state and synced to the browser's `sessionStorage`. This prevents the loss of chat history when navigating away from the Chat tab.
- **Dynamic UI Alignment:** Messages are styled dynamically based on their `role`. User queries are pushed to the right side with a distinct primary color, while Assistant responses are rendered natively on the left.
- **Advanced Filtering Options:** Beneath the chat input, users can narrow the backend search parameters using manual drop-downs (Interaction Type, Tags, Start Date, and End Date).
- **Communication:** Submitting the form delegates an HTTP `POST` request to `/api/chatbot/query` with the user ID, query string, and applied filters.

---

## 2. Backend Orchestration (`chatbotService.js` & Routes)

When a request hits `backend/routes/chatbot.js`, control is passed to the `chatbotService.js`.

### Workflow Execution:
1. **Embedding Backfill:** 
   Before querying, the service checks if any freshly added user interactions are missing embeddings. It automatically fetches those records (`_backfillMissingEmbeddings`) and dynamically generates semantic vectors in the background so that newly added notes are instantly searchable.
2. **Retrieval Strategy Factory (Strategy Pattern):**
   The system gracefully establishes how to query the database using the factory pattern.
   - **`VectorRetrievalStrategy` (Primary):** Searches the database by evaluating mathematical cosine-similarity between the query and database records.
   - **`KeywordRetrievalStrategy` (Fallback):** If vector generation fails (e.g. rate limit), this strategy executes an `ILIKE` substring search as a flawless fallback.
3. **Synthesis:** 
   Once the relevant rows are grabbed from the DB, they are normalized and passed over to `aiService.answerSearchQuestion` to summarize the findings.

---

## 3. AI Module (`aiService.js`)

`aiService.js` acts as a multi-LLM router using the **Adapter Pattern**. It bridges connections to Google Gemini and Groq, maximizing speed and cost-effectiveness.

### Component Features:
- **Embedding Generation (`createSearchEmbedding`):**
  - Converts user queries (and backfills raw interaction notes) into coordinates (embeddings).
  - Uses the **Google Gemini API** (`gemini-embedding-2` model). 
  - Restricts array output to exactly `768` dimensions (`outputDimensionality: 768`) to match the PostgreSQL schema.
- **Answer Generation (`answerSearchQuestion`):**
  - Synthesizes the final conversational reply sent to the frontend.
  - Takes the top 8 database search results, structures them as JSON context, and feeds them to the **Groq API** (`llama-3.3-70b-versatile`). 
  - Instructions force it: *"Answer ONLY from provided search results."*
  - **Deterministic Fallback:** If the LLM call drops, it gracefully parses the highest-ranking search result and returns a raw string response.

---

## 4. Vector Database & Storage (`chatSearchRepository.js`)

At the core of the RAG system sits the **Supabase PostgreSQL** instance, heavily utilizing the `pgvector` extension.

### Schema & Indexing (`init_db.js`):
- Features a column `embedding vector(768)` located directly on the `interactions` table.
- Speeds up highly complex spatial similarity calculations via an `ivfflat` index `(embedding vector_cosine_ops)`.

### Search Logic (`searchByVector`):
When searching, the backend builds a programmatic SQL sequence:
1. It applies traditional string filters appended to a `WHERE` clause (Date range, Types, JSONB Tags).
2. Uses the operator `<=>` (Cosine distance) against the query vector array.
3. Maps closeness into a `similarity` float `(1 - (i.embedding <=> vectorLiteral))`.
4. Returns the topmost similar events to guide the AI.

---

## Technical Flow Diagram

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant ChatbotService
    participant AIService
    participant PostgreSQL
    
    User->>Frontend: Asks: "Who did I meet on Friday?"
    Frontend->>ChatbotService: POST /api/chatbot/query
    
    ChatbotService->>AIService: Check missing db embeddings (Backfill)
    AIService->>PostgreSQL: Updates missing row vectors
    
    ChatbotService->>AIService: createSearchEmbedding(query)
    AIService-->>ChatbotService: Returns 768-dimension Vector
    
    ChatbotService->>PostgreSQL: searchByVector(Vector + Filters)
    PostgreSQL-->>ChatbotService: Returns Top 8 Matching Rows
    
    ChatbotService->>AIService: answerSearchQuestion(Rows + Query)
    AIService-->>ChatbotService: "You met Manoj on Friday." (LLaMA-3.3)
    
    ChatbotService-->>Frontend: Returns Conversational JSON string
    Frontend-->>User: Renders assistant bubble
```
