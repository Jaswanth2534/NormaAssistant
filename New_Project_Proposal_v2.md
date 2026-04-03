# Project Proposal: Nexus – The Intelligent Context-Aware Relationship Manager

## 1. Description of the Use Case
**Problem Statement**
Modern networking and personal relationship management suffer from extreme data fragmentation and high maintenance overhead. Important interaction context is lost across emails, calendars, and chat logs. Traditional CRM systems fail for individuals because they require manual entry (Adoptability Barrier) and start as empty shells (Cold-Start Problem).

**Proposed Solution**
**Nexus** is a relationship management engine that eliminates manual friction. It automates data ingestion from existing digital tools (Google/Office 365) and uses AI to transform raw interaction logs into a searchable knowledge base. It prioritizes meaningful connections through automated analytics and removes clutter with intelligent validation.

## 2. Key Functionalities (MVP + Enhancements)

**Core Foundations:**
- **Native Authentication & Account Linking**: Secure internal login (Email/Password) with the ability to link Google/Outlook accounts post-authentication to enable data flow.
- **Manual & Bulk Contact Management**: Full CRUD capabilities for adding contacts manually or importing via CSV to populate the initial database.
- **Interaction Timeline & Logging**: A central "Logbook" view for each contact showing a chronological timeline of all meetings, emails, and manual notes.
- **Automated Interaction Ingestion**: Seamless ingestion of interaction data from linked external accounts (Calendar/Email metadata).
- **Validation Service**: Intelligent Duplicate Contact Detection using fuzzy name matching to keep the logbook clean and professional.

**Intelligence & Search:**
- **Automated Log Categorization (AI)**: Automatically identifies topics and tags from raw log entries to organize interactions without manual effort.
- **Natural Language Search**: Semantic querying (e.g., "Find the person I logged a call with about the marketing plan.") using PostgreSQL full-text search.

**Notifications & Productivity:**
- **Integrated Notification System**: Customizable follow-up reminders and automated inactivity alerts (e.g., "Reconnect with this contact") delivered via dashboard and email.
- **Quick-Logging Interface**: A high-speed interface for manual note-taking with tag-based filtering (Investor, Friend, Client) and priority flags.
- **Attachments**: Support for attaching relevant files (PDFs, images) directly to interaction logs.

## 3. Technical Stack & Architecture

- **Frontend**: React.js with Tailwind CSS (Dynamic Dashboard & Visualizations).
- **Backend API**: Node.js/Express (Modular Monolith or Microservices approach).
- **Database**: PostgreSQL (Relational data + Full-text search engine).
- **AI/NLP**: OpenAI GPT API (Summarization) + Local NLP libraries (Rule-based classification).
- **Integrations**: Google People API (Contacts), Google Calendar API, SendGrid (Notifications).

**Architectural Tactics:**
- **Strategy Pattern**: Selects between fast Rule-Based tagging (for low complexity) vs. LLM Summarization (for rich text) to optimize cost and latency.
- **Adapter Pattern**: Normalizes data from diverse sources (Google, CSV imports, Manual entry) into a unified internal schema.
- **Observer Pattern**: Triggers analytics recalculations and notification alerts immediately upon new interaction logging.

## 4. Prototype Development Plan (5 Members - 4 Weeks)

**Week 1: Schema & Foundation**
- **Architecture**: DB Schema design and API boilerplate.
- **Onboarding**: OAuth 2.0 implementation and Contact Sync service (Solving Cold Start).

**Week 2: Automated Ingestion & Core CRUD**
- **Ingestion**: Background workers for Calendar/Email auto-logging.
- **Core Ops**: Contact CRUD with integrated Duplicate Detection (Validation Service).
- **Attachments**: Support for attaching meeting files/slides to interactions.

**Week 3: AI Intelligence & Notifications**
- **AI Layer**: LLM-powered log categorization and Natural Language Search tuning.
- **Notifications**: Implementation of the Reminder Engine and alert triggers.
- **Search**: Advanced filtering and keyword search implementation.

**Week 4: Visualization, Dashboard & Polish**
- **Dashboard**: Interactive charts (Interaction Trends, Recently Viewed).
- **Reminders**: Notification engine for follow-ups.
- **Testing**: Cross-browser testing and final UI/UX polish.

## 5. Team Responsibilities (5 Members)

- **Member 1 (Auth & Account Linking)**: Native Authentication system, OAuth integration for external account linking, and Session Management.
- **Member 2 (Automated Ingestions)**: Calendar/Email API background workers, Interaction Ingestion pipeline.
- **Member 3 (Core Services & Validation)**: PostgreSQL DB management, CRUD API, Duplicate Contact Detection algorithm.
- **Member 4 (AI & Search Engine)**: LLM Prompt engineering for log categorization, NLP Search logic, and tag generation.
- **Member 5 (UX & Notifications)**: React Dashboard, Notification System integration, Reminders UI, and general UX polish.

## 6. Domain and Impact
**Domain**: Productivity / Knowledge Management (Personal/Professional CRM).
**Impact**: Nexus turns a passive list of numbers into an active garden of relationships. By automating the "boring" parts of networking (logging and searching), users can focus on the "human" parts (connecting and collaborating), leading to higher professional success and stronger personal bonds.
