import sql from './db.js';

async function cleanup() {
  try {
    console.log("Starting DB cleanup and synchronization...");

    // 1. Drop existing FK constraints on contacts/interactions/reminders if they point to the wrong place
    await sql`ALTER TABLE contacts DROP CONSTRAINT IF EXISTS contacts_user_id_fkey`;
    await sql`ALTER TABLE interactions DROP CONSTRAINT IF EXISTS interactions_user_id_fkey`;
    await sql`ALTER TABLE reminders DROP CONSTRAINT IF EXISTS reminders_user_id_fkey`;
    console.log("Dropped constraints.");

    // 2. Perform Migration: Convert all user_id columns to internal UUID from users.id
    const mapping = await sql`SELECT id, supabase_id FROM users`;
    for (const m of mapping) {
        // Update contacts
        await sql`UPDATE contacts SET user_id = ${m.id} WHERE user_id = ${m.supabase_id}`;
        // Update interactions
        await sql`UPDATE interactions SET user_id = ${m.id} WHERE user_id = ${m.supabase_id}`;
        // Update reminders
        await sql`UPDATE reminders SET user_id = ${m.id} WHERE user_id = ${m.supabase_id}`;
    }
    console.log("Data migrated to internal IDs.");

    // 3. Re-add constraints pointing to users(id) correctly
    await sql`ALTER TABLE contacts ADD CONSTRAINT contacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`;
    await sql`ALTER TABLE interactions ADD CONSTRAINT interactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`;
    await sql`ALTER TABLE reminders ADD CONSTRAINT reminders_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`;
    console.log("Constraints restored correctly.");

    console.log("DB Synchronization Complete!");
  } catch (e) {
    console.error("Cleanup failed:", e);
  }
  process.exit();
}
cleanup();
