# Task 5: Automated Interaction Categorization — Report

## 1. Overview

Task 5 transforms our CRM from a simple log-keeper into an smart/intelligent AI powered relationship assistant. Raw unstructured data is automatically converted into clean, structured and searchable data using AI. We introduced a **Dual-Entry log system**, **asynchronous AI enrichment**, a **switchable Expert timeline**, **smart filtering**, and a **interactive layout** all built on top of the existing PERN stack.

---

## 2. Architectural Decisions

### 2.1 AI Provider Strategy — Groq Primary, Gemini Fallback

| Role | Provider | Model | Why |
|---|---|---|---|
| **Primary** | Groq Cloud | `openai/gpt-oss-120b` | This model has very high rate limits and is faster than Gemini Flash for structured JSON |
| **Fallback** | Google Gemini | `gemini-2.5-flash` | Activates automatically on any Groq rate-limit or timeout |

**How we kept the code clean without downloading extra libraries:**
Usually, to use Groq AI we have to download their specific "translation library". But Groq copied OpenAI's exact "language" format.

So we installed the standard `openai` library into our app. All we had to do was change the "mailing address" (the URL) in the code. This keeps our app much smaller, faster, and easier to maintain.

### 2.2 Design Patterns Applied

| Pattern | File | Purpose |
|---|---|---|
| **Adapter** | `aiService.js` | Normalizes different API responses (Groq & Gemini) into a consistent `InteractionMetadata` object |
| **Strategy** | `aiService.js` | Groq is tried first, on failure the code automatically switches to the Gemini API |
| **Strategy** | `interactionService.js` | Two logging strategies: `ManualLogStrategy` (Quick Log) and `AILogStrategy` (Expert Log) |
| **Observer** | `interactionService.js` | After saving Quick Log AI enrichment runs asynchronously without blocking the response |

---

## 3. Layer-by-Layer Implementation

### 3.1 Database Updates

1. **AI Storage:** Added two new columns directly to the database exactly for the AI. One saves the clean summary (`ai_metadata`), and the other acts as a loading status tracker (`ai_status`).
2. **Optimised Searching:** Added a **GIN index** onto the newly generated AI tags. Guarantees that when a user clicks a tag in the Expert View, the app queries the database and filters the timeline instantly without getting stuck loading.


**The `ai_metadata` JSONB shape:**
```json
{
  "summary": "Discussed BRSM project budget; finalize numbers by Tuesday.",
  "tags": ["Budget", "ProjectUpdate", "FollowUp"],
  "entities": ["BRSM project"],
  "detectedDate": "2026-04-18T00:00:00.000Z",
  "interactionType": "call",
  "hasFollowUp": true,
  "followUpNote": "Finalize numbers by Tuesday"
}
```

---

### 3.2 AI Service — `aiService.js` (Dual-Provider Architecture)

**1. Adapter Pattern Implementation**
The Adapter pattern builds a bridge between our expected internal structure (`Target_Interface`) and the external APIs (`Adaptee`).

```mermaid
classDiagram
    direction LR
    class Client_InteractionService {
        +enrichInBackground(rawText)
    }
    class Target_Interface {
        <<interface>>
        +analyzeInteraction(rawText) : JSON
    }
    class Adapter_AIService {
        -_cleanJson(raw)
        -_normalize(parsed)
        +analyzeInteraction(rawText) : JSON
    }
    class Adaptee_ExternalAPIs {
        +Groq_ChatCompletion()
        +Gemini_GenerateContent()
    }
    
    Client_InteractionService --> Target_Interface : Expects structured JSON
    Target_Interface <|.. Adapter_AIService : Implements
    Adapter_AIService --> Adaptee_ExternalAPIs : Calls and formats output
```

This is the core of Task 5. It implements both the **Adapter Pattern** and a **Provider Strategy** pattern to guarantee uptime.

**Execution Flow:**
```
anayzeInteraction(rawText)
  │
  ├─ 1. Try Groq (openai/gpt-oss-120b)
  │       ├─ Success → return normalized metadata  
  │       └─ Failed (429 / timeout) ──────────────────────────────┐
  │                                                               │
  └─ 2. Fallback: Try Gemini (gemini-2.5-flash) ◀────────────────┘
            ├─ Success → return normalized metadata
            └─ Failed → throw error to caller
```

**Key design choices:**
- **Smart Loading**: Instead of connecting to the AI when the app starts, it waits until you actually click "Analyze". Prevents the server from crashing/throwing errors if an AI key is missing.
- **One Master Prompt**: We use the exact same instructions whether we are asking Groq or Gemini. Guarantees the answer always looks the same no matter which AI responds.
- **Safety before saving**: Before letting the AI save data to the database, we force limits (like a maximum of 8 tags and 10 entities) so the UI cards don't stretch and break.

---

### 3.3 Data Processing — `interactionService.js`

**Background AI Processing (Observer Pattern):**
To make the app feel fast we built a system that never makes the user wait on a loading screen. So when a user logs a note app saves the raw text and closes the popup. Meanwhile the server contacts the AI in the background to generate the summary and tags without interrupting the user's workflow.

---

### 3.4 User Interface — `BioView.jsx` (Frontend Updates)

Completely rebuilt the contact page.

#### 3.4.1 The Dual-Entry Popup (Strategy Pattern)
The "Log Interaction" popup now has two tabs. Depending on tab you click the app switches its internal "strategy" on how it gathers and saves your data.

```mermaid
classDiagram
    direction TB
    class Context_LogModal {
        +activeTab: String
        +renderForm()
    }
    class Strategy_FormLayout {
        <<interface>>
        +render()
        +handleSave()
    }
    class ConcreteStrategy_QuickLog {
        +renderInputs() 
        +instantDatabaseSave() 
    }
    class ConcreteStrategy_ExpertLog {
        +renderThoughtDump() 
        +waitForAIAnalysis() 
    }

    Context_LogModal o-- Strategy_FormLayout : Switches UI based on active tab
    Strategy_FormLayout <|.. ConcreteStrategy_QuickLog
    Strategy_FormLayout <|.. ConcreteStrategy_ExpertLog
```

*   **Quick Log Strategy**: A fast, simple form. Click save and you're done.
*   **Expert Log Strategy**: A text box where you can type a messy thought dump. Click "Analyze" and the AI organizes it for you before you save.


#### 3.4.2 The RAW vs AI Toggle
Instead of deleting the original messy notes, the timeline cards keep both versions. Added a slick button that lets you flip back and forth between what you originally typed (`[RAW]`) and the clean summary the AI generated (`[✦ AI]`). 

#### 3.4.3 Searchable "Expert View" Tab
Added a new tab that acts like a search/filter engine for your CRM. It lists every tag the AI has automatically generated. Clicking any tag instantly filters your entire timeline to show only matching cards.

#### 3.4.4 The Interactive GitHub Heatmap
Built an activity graph. It perfectly maps out your entire activity, automatically keeping the months and days labeled neatly along the edges.

---
