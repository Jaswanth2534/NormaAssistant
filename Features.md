# Norma: Key Prototype Features (4-Week Scope)

This document outlines the essential features for the **Norma** prototype, batched logically for a 4-week development cycle by a team of 5.

---

### Batch 1: Core Foundation & Contact Management
*Focus: Secure native access, manual entries, and external linkage.*
- **Native User Authentication**: Secure native login system using Email and Password for primary access.
- **External Account Linkage**: Post-login capability to link Google, Outlook, and other service accounts to the user profile.
    - *Example*: After logging in, the user connects their Google account to authorize contact and calendar syncing.
- **Manual & Bulk Contact Onboarding**: Full flexibility to manually add individual contacts or bulk import via CSV.
- **Intelligent Deduplication**: Automatic detection and merging of duplicate contacts during manual or linked data ingestion.

### Batch 2: Smart Interaction Ingestion & Timeline
*Focus: Effortless data capture and history visualization.*
- **Automated Activity Logging**: Background capture of interaction metadata from Google Calendar events and Email headers.
- **Chronological Interaction Timeline**: A dedicated view for each contact showing the full history of communications in a visual timeline.
    - *Example*: Quickly scrolling back to see all logs with a client from Jan to March in a linear view.
- **Contextual Manual Notes**: A "Quick-Log" interface for adding brief observations or voice-to-text memos.
    - *Example*: Adding a note: "Met at lunch; liked the proposed budget" in under 5 seconds.
- **Priority & Location Tracking**: Simple tagging for "Important" interactions and location context (Zoom, Office, Conference).

### Batch 3: AI-Driven Log Intelligence & Search
*Focus: Transforming raw logs into searchable knowledge.*
- **Automated Interaction Categorization**: Using LLMs to categorize raw log entries into clear business or personal categories (e.g., #Hiring, #Feedback).
    - *Example*: Automatically tagging a log entry "Discussed recruitment plan" with #HumanResources.
- **Natural Language Search**: Finding contacts and specific past logs using conversational queries.
    - *Example*: Searching for: "Who did I log a meeting with about the budget last week?"
- **Entity Extraction**: Automatically identifying names, companies, and dates within log notes for better cross-linking.

### Batch 4: Automated Notification & Reminder System
*Focus: Proactive follow-ups and relationship maintenance.*
- **Customizable Follow-up Reminders**: Ability to set manual reminders for specific contacts at user-defined intervals.
    - *Example*: Setting a follow-up alert for "Next Tuesday" right after logging a meeting.
- **Smart Inactivity Alerts**: System triggers notifications when a high-priority contact hasn't had any interaction logged in 60 days.
- **Unified Action Dashboard**: A centralized view showing all pending reminders, recent logs, and upcoming follow-ups.

### Batch 5: Data Security & Portability
*Focus: Ensuring trust and standard compliance.*
- **AES-256 Encryption**: Protecting sensitive personal and professional notes at rest.
- **Privacy-First Processing**: Scrubbing sensitive fields (like phone numbers) before sending data to external AI APIs.
- **Standard Data Export**: Allowing users to export their knowledge base as a structured CSV or JSON for backup.
