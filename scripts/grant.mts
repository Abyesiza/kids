import { client } from '../lib/db.mts';
import { createInterface } from 'node:readline/promises';

const prompt = createInterface({ input: process.stdin, output: process.stdout });
try {
  const email = (await prompt.question('Verified admin email: ')).trim();
  const rows = await client`insert into kidsnami.admins(id)
    select id from auth.users where lower(email)=lower(${email}) and email_confirmed_at is not null
    on conflict(id) do update set id=excluded.id returning id`;
  if (!rows.length) throw new Error('No confirmed account with that email');
  console.log('Admin access granted');
} finally {
  prompt.close();
  await client.end();
}
