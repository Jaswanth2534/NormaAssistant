import sql from './db.js';

async function initializeDB() {
  console.log('Connecting to Supabase and initializing database schema...');

  try {
    // 1. Enable pgvector extension for AI Natural Language Search
    await sql`CREATE EXTENSION IF NOT EXISTS vector;`
    console.log('✅ pgvector extension ensured');

    // 2. Create Users Table
    await sql`
      CREATE TABLE IF NOT EXISTS users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          supabase_id UUID UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL,
          name TEXT,
          google_id TEXT UNIQUE,
          outlook_id TEXT UNIQUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "users" table created');

    // 3. Create Contacts Table
    await sql`
      CREATE TABLE IF NOT EXISTS contacts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          email TEXT,
          phone TEXT,
          company TEXT,
          source TEXT NOT NULL,
          provider_id TEXT,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "contacts" table created');

    // 4. Create Interactions (Logbook) Table
    // This includes a vector(1536) column for OpenAI embeddings!
    await sql`
      CREATE TABLE IF NOT EXISTS interactions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
          interaction_type TEXT NOT NULL, -- 'meeting', 'email', 'note', 'quick_log'
          content TEXT NOT NULL,
          date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          embedding vector(1536), -- AI Embeddings column for Natural Language Search
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "interactions" table created');

    // 5. Create Interaction Tags Table
    await sql`
      CREATE TABLE IF NOT EXISTS interaction_tags (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          interaction_id UUID REFERENCES interactions(id) ON DELETE CASCADE,
          tag_name TEXT NOT NULL
      );
    `
    console.log('✅ "interaction_tags" table created');

    // 6. Create Reminders Table
    await sql`
      CREATE TABLE IF NOT EXISTS reminders (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
          type TEXT CHECK (type IN ('HEALTH', 'MANUAL', 'CALENDAR')) NOT NULL,
          due_date TIMESTAMP WITH TIME ZONE NOT NULL,
          description TEXT NOT NULL,
          status TEXT DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED', 'DISMISSED')),
          external_id TEXT UNIQUE, -- Useful for calendar event deduplication
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "reminders" table created');

    console.log('🚀 Supabase Database fully initialized successfully!');

  } catch (error) {
    console.error('❌ Failed to initialize database:', error);
  } finally {
    // Close connection properly
    await sql.end();
  }
}

// Execute the async function
initializeDB();
