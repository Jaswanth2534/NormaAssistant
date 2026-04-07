import sql from './db.js';

async function updateDB() {
  console.log('Connecting to Supabase to update to the combined schema...');

  try {
    // 1. Drop existing tables if they exist to start fresh
    await sql`DROP TABLE IF EXISTS interaction_tags CASCADE;`
    await sql`DROP TABLE IF EXISTS interactions CASCADE;`
    await sql`DROP TABLE IF EXISTS contacts CASCADE;`
    await sql`DROP TABLE IF EXISTS users CASCADE;`
    
    // Drop ENUM if it exists
    await sql`DROP TYPE IF EXISTS interaction_type_enum CASCADE;`

    // 2. Enable pgvector
    await sql`CREATE EXTENSION IF NOT EXISTS vector;`
    
    // 3. Create ENUM for interaction types
    await sql`
      CREATE TYPE interaction_type_enum AS ENUM ('MEETING', 'EMAIL', 'NOTE', 'QUICK_LOG');
    `

    // 4. Create Users Table (Combined: Added 'name' and 'updated_at')
    await sql`
      CREATE TABLE users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          name TEXT,
          google_id TEXT UNIQUE,
          outlook_id TEXT UNIQUE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "users" table created');

    // 5. Create Contacts Table (Combined: Single 'name' field, added 'phone', 'updated_at')
    await sql`
      CREATE TABLE contacts (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          email TEXT,
          phone TEXT,
          company TEXT,
          position TEXT,
          last_contacted_at TIMESTAMP WITH TIME ZONE,
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "contacts" table created');

    // 6. Create Interactions Table 
    // (Combined: Used ENUM for 'type', added TEXT[] for 'tags', kept vector)
    await sql`
      CREATE TABLE interactions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE CASCADE,
          contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE,
          type interaction_type_enum NOT NULL, 
          content TEXT NOT NULL,
          date TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          embedding vector(1536), 
          tags TEXT[], -- array of strings for AI generated tags!
          created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `
    console.log('✅ "interactions" table created (with ENUM, vector, and TEXT[] tags)');

    console.log('🚀 Supabase Database successfully updated to the newly combined schema!');

  } catch (error) {
    console.error('❌ Failed to update database:', error);
  } finally {
    await sql.end();
  }
}

updateDB();
