import { all } from '../src/db.js';
async function test() {
  const columns = await all("SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'users'");
  console.log(columns);
  process.exit(0);
}
test();
