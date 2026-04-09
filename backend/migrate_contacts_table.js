import sql from './db.js';

async function migrate() {
    console.log('Starting contacts table migration...');
    try {
        await sql`
            CREATE TABLE IF NOT EXISTS contacts (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                user_id UUID REFERENCES users(supabase_id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                email TEXT,
                source TEXT NOT NULL, -- 'google', 'outlook', 'manual', 'csv'
                provider_id TEXT,    -- The ID from the original provider
                created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
            );
        `;
        console.log('Contacts table created or already exists.');
        
        // Add index for performance
        await sql`CREATE INDEX IF NOT EXISTS idx_contacts_user_id ON contacts(user_id);`;
        console.log('Index on user_id created.');
        
        process.exit(0);
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

migrate();
