import sql from './db.js';

async function check() {
  const c = await sql`SELECT * FROM contacts WHERE id = '02d01f5c-4581-48de-9d85-da603ff37529'`;
  console.log("Contact:", c);
  process.exit();
}
check();
