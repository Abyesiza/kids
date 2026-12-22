import { readFileSync } from 'node:fs';
import { drizzle } from 'drizzle-orm/postgres-js';
import { integer, jsonb, pgSchema, text, uuid, timestamp } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import type { Product, Settings, Order } from './catalog.mts';

const { host, port, user, database, DB_PASSWORD: password } = process.env;
if (!host || !port || !user || !database || !password) throw new Error('Missing store database settings');
export const client = postgres({
  host,
  port: Number(port),
  user,
  database,
  password,
  ssl: { ca: readFileSync('lib/supabase-ca.crt', 'utf8') },
  prepare: false,
  max: 3,
  idle_timeout: 20,
  connect_timeout: 15,
});
export const db = drizzle(client);
const store = pgSchema('kidsnami');
export const products = store.table('products', {
  id: text().primaryKey(),
  price: integer().notNull(),
  stock: integer().notNull(),
  listing: jsonb().$type<Omit<Product, 'id' | 'stock' | 'price' | 'revision'>>().notNull(),
  revision: integer().notNull().default(1),
});
export const settings = store.table('settings', {
  id: integer().primaryKey(),
  value: jsonb().$type<Settings>().notNull(),
  revision: integer().notNull().default(1),
});
export const admins = store.table('admins', { id: uuid().primaryKey() });
export const orders = store.table('orders', {
  id: uuid().primaryKey(),
  name: text().notNull(),
  phone: text().notNull(),
  address: text().notNull(),
  total: integer().notNull(),
  items: jsonb().$type<Order['items']>().notNull(),
  customer: uuid(),
  status: text().$type<Order['status']>().notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
