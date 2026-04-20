import sql from './db.js';

async function check() {
  const supabaseId = 'a8772987-8aa6-4d09-8f60-27af63b598ff';
  const user = await sql`SELECT id FROM users WHERE supabase_id = ${supabaseId}`;
  if (!user[0]) { console.log("User not found!"); process.exit(); }
  const internalId = user[0].id;
  
  console.log("Supabase ID:", supabaseId);
  console.log("Internal ID:", internalId);

  const contactSample = await sql`SELECT id, user_id FROM contacts LIMIT 1`;
  console.log("Contact user_id sample:", contactSample[0]?.user_id);
  
  const interactionSample = await sql`SELECT id, user_id FROM interactions LIMIT 1`;
  console.log("Interaction user_id sample:", interactionSample[0]?.user_id);

  const contactsWithSupabase = await sql`SELECT count(*) FROM contacts WHERE user_id = ${supabaseId}`;
  console.log("Contacts with Supabase ID:", contactsWithSupabase[0].count);

  const contactsWithInternal = await sql`SELECT count(*) FROM contacts WHERE user_id = ${internalId}`;
  console.log("Contacts with Internal ID:", contactsWithInternal[0].count);

  process.exit();
}
check();
