import sql from './db.js';

async function check() {
  const supabaseId = 'a8772987-8aa6-4d09-8f60-27af63b598ff';
  const user = await sql`SELECT id FROM users WHERE supabase_id = ${supabaseId}`;
  const internalId = user[0].id;
  
  console.log("Supabase ID:", supabaseId);
  console.log("Internal ID:", internalId);

  const distinctUserIds = await sql`SELECT DISTINCT user_id FROM interactions`;
  console.log("All distinct user_ids in interactions:", distinctUserIds);

  const bySupabase = await sql`SELECT count(*) FROM interactions WHERE user_id = ${supabaseId}`;
  console.log("Count with Supabase ID:", bySupabase);

  const byInternal = await sql`SELECT count(*) FROM interactions WHERE user_id = ${internalId}`;
  console.log("Count with Internal ID:", byInternal);

  process.exit();
}
check();
