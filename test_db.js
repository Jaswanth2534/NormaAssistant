import sql from './backend/db.js';

async function test() {
  const users = await sql`SELECT id, supabase_id FROM users`;
  console.log("Users:", users);

  const interactions = await sql`SELECT count(*) FROM interactions`;
  console.log("Interactions Count:", interactions);

  const recent = await sql`
      SELECT i.*, c.name as contact_name, c.email as contact_email
      FROM interactions i
      JOIN contacts c ON i.contact_id = c.id
      ORDER BY i.date DESC
      LIMIT 5
    `;
    
  console.log("Global Recent Interactions:", recent);
  
  process.exit(0);
}
test();
