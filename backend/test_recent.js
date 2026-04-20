import { default as interactionRepository } from './repositories/interactionRepository.js';

async function test() {
  try {
    const recent = await interactionRepository.getRecentByUserId('07c1d10e-66d9-49a3-b8de-280a751858f7', 5);
    console.log("Recent length:", recent.length);
    console.log("First item:", recent[0]);
  } catch (e) {
    console.error(e);
  }
  process.exit();
}
test();
