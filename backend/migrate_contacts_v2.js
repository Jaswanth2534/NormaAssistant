import sql from './db.js';

async function migrate() {
  console.log('Migrating contacts table to support phone and company fields...');
  try {
    await sql`
      ALTER TABLE contacts 
      ADD COLUMN IF NOT EXISTS phone TEXT,
      ADD COLUMN IF NOT EXISTS company TEXT
    `;
    console.log('✅ Columns added successfully to "contacts" table');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

migrate();
