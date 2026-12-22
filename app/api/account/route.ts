import { desc, eq } from 'drizzle-orm';
import { identity, failure, privateJson } from '@/lib/identity';
import { db, orders } from '@/lib/db.mts';

export async function GET(request: Request) {
  const user = await identity(request);
  if (!user) return failure('Please sign in with a verified email.', 401);
  const history = await db
    .select()
    .from(orders)
    .where(eq(orders.customer, user.id))
    .orderBy(desc(orders.createdAt));
  return privateJson({ admin: user.admin, orders: history });
}
