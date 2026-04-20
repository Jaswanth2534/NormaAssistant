import userRepository from './repositories/userRepository.js';

async function test() {
  try {
    const user = await userRepository.findBySupabaseId('a8772987-8aa6-4d09-8f60-27af63b598ff');
    console.log("User by Supabase:", user);
  } catch (e) {
    console.error(e);
  }
  process.exit();
}
test();
