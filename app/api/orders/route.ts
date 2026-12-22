import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db, orders, products, settings } from '@/lib/db.mts';
import { delivery } from '@/lib/catalog.mts';
import { identity, failure } from '@/lib/identity';

const checkout = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .regex(/^(?:0|\+256)7\d{8}$/),
  address: z.string().trim().min(5).max(400),
  total: z.number().int().positive(),
  items: z
    .array(
      z.object({
        id: z.string().max(64),
        size: z.string().max(100),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(30),
});

const conflict = () => Response.json({ error: 'Prices or stock changed. Review your bag.' }, { status: 409 });

export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return Response.json({ error: 'Expected JSON' }, { status: 415 });
  }
  const input = checkout.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: 'Check your details and bag items.' }, { status: 400 });
  const order = input.data;
  const quantities = new Map<string, number>();
  for (const item of order.items) {
    const quantity = (quantities.get(item.id) ?? 0) + item.quantity;
    if (quantity > 20) return Response.json({ error: 'Maximum 20 per product.' }, { status: 400 });
    quantities.set(item.id, quantity);
  }
  try {
    const user = await identity(request);
    if (request.headers.has('authorization') && !user) return failure('Session expired. Sign in again.', 401);
    return await db.transaction(async (tx) => {
      const [config] = await tx.select().from(settings).where(eq(settings.id, 1)).for('share');
      const rows = await tx
        .select()
        .from(products)
        .where(
          inArray(
            products.id,
            order.items.map((i) => i.id)
          )
        )
        .orderBy(products.id)
        .for('update');
      const [existing] = await tx.select().from(orders).where(eq(orders.id, order.id));
      if (existing) {
        const same =
          existing.total === order.total &&
          existing.name === order.name &&
          existing.phone === order.phone &&
          existing.address === order.address &&
          existing.items.length === order.items.length &&
          existing.items.every(
            (item, i) =>
              item.id === order.items[i].id &&
              item.size === order.items[i].size &&
              item.quantity === order.items[i].quantity
          );
        return same ? Response.json({ id: order.id }) : conflict();
      }
      let subtotal = 0;
      const items = [];
      for (const line of order.items) {
        const row = rows.find((p) => p.id === line.id);
        if (!row || row.stock < line.quantity) return conflict();
        const { active, sizes, name } = row.listing;
        if (!active || (sizes.length ? !sizes.includes(line.size) : line.size !== '')) return conflict();
        row.stock -= line.quantity;
        subtotal += line.quantity * row.price;
        items.push({ ...line, price: row.price, name });
      }
      if (subtotal + delivery(subtotal, config.value) !== order.total || order.total > 2147483647)
        return conflict();
      await tx.insert(orders).values({ ...order, items, customer: user?.id });
      for (const row of rows) {
        await tx
          .update(products)
          .set({ stock: row.stock, revision: row.revision + 1 })
          .where(eq(products.id, row.id));
      }
      return Response.json({ id: order.id }, { status: 201 });
    });
  } catch (error) {
    console.error('Checkout unavailable', error instanceof Error && error.name);
    return Response.json({ error: 'Could not confirm your order. Please retry.' }, { status: 503 });
  }
}
