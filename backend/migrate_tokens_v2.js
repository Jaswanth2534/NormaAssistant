import sql from './db.js';

async function migrate() {
  console.log('Migrating users table to support persistent tokens...');
  try {
    // Add columns if they don't exist
    await sql`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS google_token TEXT,
      ADD COLUMN IF NOT EXISTS google_refresh_token TEXT,
      ADD COLUMN IF NOT EXISTS outlook_token TEXT,
      ADD COLUMN IF NOT EXISTS outlook_refresh_token TEXT
    `;
    console.log('✅ Columns added successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrate();
