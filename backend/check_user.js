import sql from './db.js';

async function check() {
  const user = await sql`SELECT id FROM users WHERE supabase_id = 'a8772987-8aa6-4d09-8f60-27af63b598ff'`;
  console.log("Internal ID for user:", user);
  process.exit();
}
check();
