import sql from './db.js';

async function check() {
  try {
    const interactions = await sql`SELECT user_id, contact_id FROM interactions LIMIT 1`;
    console.log("Interactions sample:", interactions);
    
    const contacts = await sql`SELECT user_id FROM contacts LIMIT 1`;
    console.log("Contacts sample:", contacts);

    const users = await sql`SELECT id, supabase_id FROM users LIMIT 1`;
    console.log("Users sample:", users);
  } catch (e) {
    console.error(e);
  }
  process.exit();
}
check();
