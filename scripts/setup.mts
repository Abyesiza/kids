import { client } from '../lib/db.mts';
import { catalog, defaults } from '../lib/catalog.mts';

try {
  await client.begin(async (sql) => {
    await sql`create schema if not exists kidsnami`;
    await sql`revoke all on schema kidsnami from public, anon, authenticated`;
    await sql`create table if not exists kidsnami.products (
      id text primary key, price integer not null check (price > 0),
      stock integer not null default 20 check (stock >= 0)
    )`;
    await sql`create table if not exists kidsnami.orders (
      id uuid primary key, name text not null, phone text not null, address text not null,
      total integer not null check (total > 0), items jsonb not null,
      status text not null default 'pending', created_at timestamptz not null default now()
    )`;
    await sql`alter table kidsnami.orders enable row level security`;
    await sql`alter table kidsnami.products enable row level security`;
    await sql`alter table kidsnami.products add column if not exists listing jsonb, add column if not exists revision integer not null default 1`;
    await sql`alter table kidsnami.orders add column if not exists customer uuid references auth.users(id) on delete set null`;
    await sql`create index if not exists orders_customer on kidsnami.orders(customer,created_at desc)`;
    await sql`create table if not exists kidsnami.admins (id uuid primary key references auth.users(id) on delete cascade)`;
    await sql`create table if not exists kidsnami.settings (id integer primary key check(id=1),value jsonb not null,revision integer not null default 1)`;
    await sql`alter table kidsnami.admins enable row level security`;
    await sql`alter table kidsnami.settings enable row level security`;
    await sql`insert into kidsnami.settings(id,value) values(1,${JSON.stringify(defaults)}::jsonb) on conflict do nothing`;
    for (const { id, price, ...listing } of catalog) {
      await sql`insert into kidsnami.products(id,price,listing) values(${id},${price},${JSON.stringify({ ...listing, image: `/${id}.webp`, active: true })}::jsonb)
        on conflict(id) do update set listing=excluded.listing where kidsnami.products.listing is null`;
    }
    await sql`alter table kidsnami.products alter column listing set not null`;
  });
  console.log('Kidsnami tables and catalog ready');
} catch (error) {
  console.error(
    'Database setup failed',
    error instanceof Error && 'code' in error ? error.code : 'Check database configuration'
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
