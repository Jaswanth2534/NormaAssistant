# NORMA – Feature Implementation Guide

## Recommended Tech Stack (PERN Stack + AI)
This tech stack combines the robust relational data integrity of PostgreSQL with a decoupled frontend and backend ecosystem, perfectly supporting complex AI integrations and scalable architectures.

- **Frontend Framework**: **React.js (via Vite)** 
  Provides a fast, highly-interactive user interface with lightning-fast local development updates.
- **Backend Framework**: **Node.js with Express.js**
  A flexible and powerful environment to build an independent RESTful API layer, handle backend business logic, and process third-party integrations.
- **Database**: **PostgreSQL**
  A robust open-source relational database precisely suited for managing the complex data relationships between users, contacts, and disparate interaction logs.
- **Database Connection**: **Postgres.js (Direct Connection)**
  Instead of an ORM, use `postgres.js` to connect directly to the database via standard connection strings (e.g., Supabase Postgres URL). This skips the ORM layer entirely, giving you precise, raw control over SQL queries and taking direct advantage of native Postgres capabilities.
- **Search & AI Embeddings**: **PostgreSQL with `pgvector`**
  Instead of basic full-text search, `pgvector` allows you to natively store and query AI embeddings of your interaction logs directly inside Postgres. This upgrades your "Natural Language Search" to true semantic search without needing a separate vector database.
- **Styling & UI**: **Tailwind CSS + shadcn/ui**
  Allows you to build beautiful, clean, and highly customizable UI components rapidly without writing CSS from scratch.
- **Authentication**: **JSON Web Tokens (JWT) + Passport.js**
  For managing secure native login sessions, alongside handling Google and Outlook OAuth strategies for account linking on the backend.
- **AI Integration**: **OpenAI API via Node.js SDK**
  Integrated natively into your Express controllers to seamlessly process Quick-Log entries, automatically tag topics, and extract entities.
- **Background Tasks/Automations**: **Node-Cron or Agenda** 
  Running inside your Node.js server to manage scheduled jobs—perfect for driving the "Automated Notification System" and daily inactivity alerts.

---

## Features to Implement

### 1. Native Authentication & Account Linking
Implement a secure system for users to sign up and log in natively. Once authenticated, users should be able to securely link their Google or Outlook accounts via OAuth. This linking ensures that metadata from calendar events and emails can be automatically synchronized into the relationship engine without manual data entry.

### 2. Contact Management (Manual & Bulk Import)
Build full CRUD (Create, Read, Update, Delete) capabilities allowing users to manage their network. Additionally, implement a bulk CSV import feature so users can format and upload their existing contact lists to rapidly populate their initial database without having to add each contact one by one.

### 3. Interaction Timeline & "Logbook" View
Create a chronological "Logbook" view for each individual contact. This interface must centrally display the complete history of interactions, encompassing past meetings, emails, and notes. The goal is to provide users with full context regarding a relationship at a single glance.

### 4. Quick-Log Interface
Develop a streamlined, "one-field" Quick-Log mode. This interface allows users to rapidly enter short conversation snippets or thoughts during or immediately after interactions. It is designed to remove the friction of traditional CRM logging forms and ensure quick capture of important context.

### 5. Automated Interaction Categorization (AI)
Integrate an AI SDK to process raw text entries from the Quick-Log mode or synced data. The AI engine must automatically identify and assign relevant topics, tags (e.g., *Hiring*, *FollowUp*, *Budget*), and extract key entities, thereby organizing interactions dynamically without requiring the user to categorize things manually.

### 6. Natural Language Search
Engineer a conversational search engine leveraging **PostgreSQL with `pgvector`**. Users should be able to type natural, intuitive queries like *"Find the person I logged a meeting with about the budget in March"*, and the system should effectively retrieve the exact contacts and associated interaction logs based on semantic vector similarity.

### 7. Automated Notification System
Implement a background event-driven engine that tracks the frequency and status of relationship interactions. The system should allow users to set customizable follow-up reminders, and it should automatically identify interaction gaps to send "smart inactivity alerts," prompting users to proactively re-engage with contacts they haven't spoken to in a while.
