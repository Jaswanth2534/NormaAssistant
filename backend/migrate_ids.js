import sql from './db.js';

async function migrate() {
  try {
    const users = await sql`SELECT id, supabase_id FROM users`;
    console.log(`Found ${users.length} users for migration.`);

    for (const user of users) {
      // Migrate Contacts
      const contactUpdate = await sql`
        UPDATE contacts 
        SET user_id = ${user.id} 
        WHERE user_id = ${user.supabase_id}
      `;
      console.log(`Updated ${contactUpdate.count} contacts for user ${user.supabase_id}`);

      // Migrate Interactions
      const interactionUpdate = await sql`
        UPDATE interactions 
        SET user_id = ${user.id} 
        WHERE user_id = ${user.supabase_id}
      `;
      console.log(`Updated ${interactionUpdate.count} interactions for user ${user.supabase_id}`);
      
      // Migrate Reminders
      const reminderUpdate = await sql`
        UPDATE reminders 
        SET user_id = ${user.id} 
        WHERE user_id = ${user.supabase_id}
      `;
      console.log(`Updated ${reminderUpdate.count} reminders for user ${user.supabase_id}`);
    }
    console.log("Migration complete!");
  } catch (e) {
    console.error("Migration failed:", e);
  }
  process.exit();
}
migrate();
