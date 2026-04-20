import sql from './db.js';

async function check() {
  const result = await sql`
    SELECT i.id as interaction_id, i.contact_id, c.id as contact_table_id
    FROM interactions i
    LEFT JOIN contacts c ON i.contact_id = c.id
    WHERE i.user_id = '500e1b9a-741e-465f-94f5-ba6147e2555c'
    LIMIT 5
  `;
  console.log("Join results:", result);
  process.exit();
}
check();
