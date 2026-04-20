import sql from './db.js';

async function check() {
  const result = await sql`SELECT * FROM contacts LIMIT 1`;
  console.log("Contact columns:", Object.keys(result[0]));
  process.exit();
}
check();
