import sql from '../db.js';

async function migrate() {
  console.log('Starting migration to Gemini 768-dim embeddings...');
  try {
    console.log('1. Dropping old ivfflat index...');
    await sql`DROP INDEX IF EXISTS interactions_embedding_ivfflat_idx`;
    
    console.log('2. Clearing existing 1536-dim embeddings so we can alter column...');
    await sql`UPDATE interactions SET embedding = NULL`;
    
    console.log('3. Altering column to vector(768)...');
    await sql`ALTER TABLE interactions ALTER COLUMN embedding TYPE vector(768)`;
    
    console.log('4. Recreating ivfflat index...');
    await sql`
      CREATE INDEX IF NOT EXISTS interactions_embedding_ivfflat_idx
      ON interactions USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100)
    `;
    
    console.log('✅ Migration to 768 dimensions successful.');
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    process.exit(0);
  }
}

migrate();
