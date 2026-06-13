import { all } from '../src/db.js';
async function test() {
  // Wait a second for schema to initialize just in case
  await new Promise(r => setTimeout(r, 1000));
  const columns = await all("SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = 'finance' AND table_name = 'users'");
  console.log(columns);
  process.exit(0);
}
test();
