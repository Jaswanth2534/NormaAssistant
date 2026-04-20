import sql from './db.js';

async function check() {
  const user = await sql`SELECT email, supabase_id FROM users WHERE id = '10edcbb3-a0b3-4b21-a7b5-4f648d05e2c9'`;
  console.log("User for 10edcbb3...:", user);
  process.exit();
}
check();
