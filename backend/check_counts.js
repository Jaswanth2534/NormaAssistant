import sql from './db.js';

async function check() {
  const internalId = '500e1b9a-741e-465f-94f5-ba6147e2555c';
  
  const cCount = await sql`SELECT count(*) FROM contacts WHERE user_id = ${internalId}`;
  console.log("Contacts for current user:", cCount);

  const iCount = await sql`SELECT count(*) FROM interactions WHERE user_id = ${internalId}`;
  console.log("Interactions for current user:", iCount);

  process.exit();
}
check();
