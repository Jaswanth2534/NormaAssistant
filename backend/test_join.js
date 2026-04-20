import sql from './db.js';

async function test() {
  const supabaseId = 'a8772987-8aa6-4d09-8f60-27af63b598ff';
  const user = await sql`SELECT id FROM users WHERE supabase_id = ${supabaseId}`;
  const internalId = user[0].id;
  
  console.log("Supabase ID:", supabaseId);
  console.log("Internal ID:", internalId);

  const results = await sql`
      SELECT i.*, c.name as contact_name, c.email as contact_email
      FROM interactions i
      INNER JOIN contacts c ON i.contact_id = c.id
      WHERE i.user_id = ${internalId}
      ORDER BY i.date DESC
      LIMIT 5
  `;
  
  console.log("Found results:", results.length);
  if (results.length > 0) {
    console.log("First result contact_name:", results[0].contact_name);
  } else {
    // Try to see if interactions exist at all for this internal ID without the join
    const interactionsOnly = await sql`SELECT count(*) FROM interactions WHERE user_id = ${internalId}`;
    console.log("Interactions count for this user (no join):", interactionsOnly);
    
    // Try to see if contacts exist at all for this user
    const contactsOnly = await sql`SELECT count(*) FROM contacts WHERE user_id = ${supabaseId}`;
    console.log("Contacts count for this user (Supabase ID):", contactsOnly);

    const contactsInternal = await sql`SELECT count(*) FROM contacts WHERE user_id = ${internalId}`;
    console.log("Contacts count for this user (Internal ID):", contactsInternal);
  }
  process.exit();
}
test();
