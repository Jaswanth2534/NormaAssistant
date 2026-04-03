# Project Proposal: Nexus – The Intelligent Context-Aware Relationship Manager

## 1. Description of the Use Case

**Who are the users or stakeholders affected by this problem?**
The primary stakeholders are networking-heavy professionals (salespeople, consultants, founders), personal researchers, and individuals who struggle to maintain consistent social and professional connections. These users rely on a wide network but lack a centralized system to recall the context of their interactions.

**What is the problem or need?**
Managing diverse relationships is challenging due to "Data Fragmentation." Critical interaction details are scattered across emails, calendar invites, and informal notes. This leads to two major issues:
1. **The Adoption Barrier**: Manual entry of interaction logs is tedious and often gets ignored.
2. **The Cold-Start Problem**: Personal CRMs feel useless initially because they require hours of setup before providing value.

**Why is this problem significant?**
Solving this allows users to transform passive contacts into active relationships. By automating the logging and organization of interactions, Nexus ensures that professional opportunities (like follow-ups) are not missed and personal connections are nurtured with context, leading to higher professional success and stronger personal bonds.

---

## 2. Key Functionalities

**Core Features**
- **Native Auth & Account Linking**: Secure internal login followed by an optional post-login linkage to Google/Outlook accounts for data synchronization.
- **Manual & Bulk Contact Management**: Full CRUD capabilities for adding contacts manually or via CSV/Google sync to populate the database instantly.
- **Chronological Interaction Timeline**: A dedicated, visual history for each contact showing a linear log of all meetings, emails, and manual notes.
- **Automated Log Categorization (AI)**: Using LLMs to automatically tag raw log entries with relative topics (e.g., #Hiring) to keep the logbook organized without effort.
- **Natural Language Query Interface**: Search contacts and histories using plain English (e.g., "Who did I log a meeting with about the budget?").
- **Integrated Notification System**: Customizable follow-up reminders and automated inactivity alerts.

**User Interaction**
Users will interact with Nexus via a **Responsive Web Interface**. The platform is designed for speed, featuring a **"Quick-Log" Dashboard** where users can input interaction notes in seconds. The interface will prioritize a visual timeline view of relationships, making it accessible on both desktop and mobile devices.

**Technical Highlights**
- **Frontend**: React.js with Tailwind CSS for a premium look and feel.
- **Backend API**: Node.js/Express (Modular service architecture).
- **Database**: PostgreSQL with Full-Text Search indexing.
- **AI Integration**: OpenAI GPT API for automated categorization and entity extraction.
- **External APIs**: Google People/Calendar API and Microsoft Graph API.

**Architectural Tactics**
1. **Modularity**: Separation of Authentication, Ingestion, and AI Processing services for isolated development and scaling.
2. **Resilience (Graceful Degradation)**: The system maintains core logging and keyword search functionality even if external AI or OAuth services are offline.
3. **Performance (Async Processing)**: Background jobs handle heavy data ingestion from linked accounts to keep the user interface fast and responsive.
4. **Security (Encryption at Rest)**: AES-256 encryption applied to all sensitive interaction notes and PII.

**Design Patterns**
- **Adapter Pattern**: Normalizing data from diverse external sources (Google, Outlook, CSV) into a single internal contact model.
- **Observer Pattern**: Triggering the notification engine and AI log processing immediately when a new interaction is successfully logged.
- **Strategy Pattern**: Selecting between simple keyword search and complex semantic AI search based on the query complexity.

**Architecture Diagram**
```text
      +---------------------+
      |   React Web App     |
      +----------+----------+
                 | (REST API)
      +----------v----------+
      |    API Gateway      | 
      +----------+----------+
                 |
    +------------+------------+---------------+
    |            |            |               |
+---v---+   +----v----+   +---v---+       +---v-----+
| Auth  |   | Ingestion|   | SEARCH|       | NOTIFY  |
|Service|   | Service |   |SERVICE|       | SERVICE |
+---+---+   +----+----+   +---+---+       +---------+
    |            |            |
    |      +-----v------------v-----+
    |      |      PostgreSQL        |
    +------> (Relational + Search)  |
           +------------------------+
```

---

## 3. Expected Time to Build a Prototype

Nexus will be developed by a team of **5 members** over a **4-week** period. The prototype will focus on implementating **3 end-to-end nontrivial functionalities**: Account Sync & Timeline, AI Log Categorization, and the Notification Engine.

**Milestones:**
- **Week 1: Research and Planning**: Finalizing the DB schema, defining API contracts, and setting up the Native Authentication / OAuth account linking setup.
- **Week 2: Design**: Designing the UI/UX for the Dashboard and the Contact Timeline. Implementing the initial Contact CRUD and manual entry flows.
- **Week 3: Development**: Core coding phase. Implementing automated ingestion from linked accounts, the LLM categorization engine, and the Natural Language search logic.
- **Week 4: Testing & Refinement**: End-to-end integration testing, unit testing for the notification triggers, and final UI polish based on usability tests.

---

## 4. Domain
**Domain**: Productivity / Personal & Professional Relationship Management.
Nexus occupies the high-impact space between simple address books and enterprise CRMs, aiming to provide a structured, AI-driven networking logbook for individuals.
