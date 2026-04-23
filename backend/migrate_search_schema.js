import sql from './db.js';

async function migrateSearchSchema() {
  console.log('Running search schema migration...');

  try {
    await sql`CREATE EXTENSION IF NOT EXISTS vector;`;

    // Interactions table hardening for Feature 5 + 6
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS type TEXT DEFAULT 'note';`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS subject TEXT;`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS external_id TEXT;`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS thread_id TEXT;`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS ai_metadata JSONB;`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS ai_status TEXT DEFAULT 'raw';`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';`;
    await sql`ALTER TABLE interactions ADD COLUMN IF NOT EXISTS embedding vector(1536);`;

    // Unique index required by interaction upsert conflict target
    await sql`
      CREATE UNIQUE INDEX IF NOT EXISTS interactions_external_unique_idx
      ON interactions (user_id, contact_id, external_id)
      WHERE external_id IS NOT NULL
    `;

    // Search acceleration indexes
    await sql`CREATE INDEX IF NOT EXISTS interactions_tags_gin_idx ON interactions USING GIN(tags);`;
    await sql`CREATE INDEX IF NOT EXISTS interactions_date_idx ON interactions(date DESC);`;
    await sql`CREATE INDEX IF NOT EXISTS interactions_type_idx ON interactions(type);`;

    // Vector index (cosine ops)
    await sql`
      CREATE INDEX IF NOT EXISTS interactions_embedding_ivfflat_idx
      ON interactions USING ivfflat (embedding vector_cosine_ops)
      WITH (lists = 100)
    `;

    console.log('✅ Search schema migration completed.');
  } catch (error) {
    console.error('❌ Search schema migration failed:', error);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

migrateSearchSchema();
