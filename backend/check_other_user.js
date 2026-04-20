import sql from './db.js';

async function check() {
  const user = await sql`SELECT email, supabase_id FROM users WHERE id = '07c1d10e-66d9-49a3-b8de-280a751858f7'`;
  console.log("User for 07c1d10e...:", user);
  process.exit();
}
check();
