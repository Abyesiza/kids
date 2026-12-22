import { desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db, orders, products, settings } from '@/lib/db.mts';
import { collections, statuses } from '@/lib/catalog.mts';
import { identity, failure, privateJson } from '@/lib/identity';
import { readStore } from '@/lib/store';

const text = z.string().trim().min(1).max(100);
const image = z
  .string()
  .trim()
  .max(1500)
  .refine(
    (value) =>
      /^\/[a-z0-9_-]+\.(webp|jpg|png)$/i.test(value) ||
      (/^https:\/\/[^/\s]+\/[^\s]+$/.test(value) && URL.canParse(value)),
    'Use an HTTPS image URL or a local /filename.webp'
  );
const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, 'Use international format, e.g. +256 followed by nine digits.');
const amount = z.number().int().min(0).max(100000000);
const revision = z.number().int().nonnegative();
const product = z.object({
  type: z.literal('product'),
  revision,
  id: z.string().max(64),
  name: text,
  category: text,
  detail: z.string().trim().min(1).max(1500),
  price: amount.positive(),
  previous: amount.optional(),
  stock: z.number().int().min(0).max(100000),
  fresh: z.boolean(),
  active: z.boolean(),
  image,
  sizes: z.array(text).max(40),
});
const config = z.object({
  type: z.literal('settings'),
  revision,
  fee: amount,
  threshold: amount,
  phone: z.union([phone, z.literal('')]),
  email: z.union([z.email(), z.literal('')]),
  whatsapp: z
    .array(phone)
    .max(10)
    .refine((numbers) => new Set(numbers).size === numbers.length, 'Remove duplicate WhatsApp numbers.'),
  categories: z
    .array(z.object({ name: text, image }))
    .min(1)
    .max(40),
  slides: z
    .array(
      z.object({
        title: text.max(18),
        accent: text.max(18),
        copy: text.max(180),
        action: text.max(24),
        filter: text,
        product: z.string().max(64),
        image,
        photo: z.boolean(),
      })
    )
    .min(1)
    .max(9),
});
const action = z.discriminatedUnion('type', [
  product,
  config,
  z.object({
    type: z.literal('order'),
    id: z.uuid(),
    status: z.enum(statuses),
    from: z.enum(statuses),
  }),
]);

export async function GET(request: Request) {
  if (!(await identity(request))?.admin) return failure('Admin access required.', 403);
  const [store, history] = await Promise.all([
    readStore(true),
    db.select().from(orders).orderBy(desc(orders.createdAt)),
  ]);
  return privateJson({ ...store, orders: history });
}

export async function POST(request: Request) {
  if (!(await identity(request))?.admin) return failure('Admin access required.', 403);
  const parsed = action.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return failure(`${issue.path.join(' ')}: ${issue.message}`, 400);
  }
  const input = parsed.data;
  const stale = () => failure('This record changed. Refresh before editing again.', 409);
  return db.transaction(async (tx) => {
    if (input.type === 'order') {
      const [order] = await tx.select().from(orders).where(eq(orders.id, input.id)).for('update');
      if (!order || order.status !== input.from) return stale();
      if (['delivered', 'cancelled'].includes(order.status))
        return failure('Completed orders cannot be changed.', 409);
      if (input.status === 'cancelled') {
        for (const line of [...order.items].sort((a, b) => a.id.localeCompare(b.id))) {
          await tx
            .update(products)
            .set({ stock: sql`${products.stock}+${line.quantity}`, revision: sql`${products.revision}+1` })
            .where(eq(products.id, line.id));
        }
      }
      await tx.update(orders).set({ status: input.status }).where(eq(orders.id, input.id));
      return privateJson({ saved: true });
    }
    const [current] = await tx.select().from(settings).where(eq(settings.id, 1)).for('update');
    if (input.type === 'product') {
      const { id, price, stock, revision, ...fields } = input;
      if (!current.value.categories.some((c) => c.name === fields.category))
        return failure('Select a current category.', 400);
      if (fields.previous !== undefined && fields.previous <= price)
        return failure('Original price must exceed the selling price.', 400);
      if (new Set(fields.sizes).size !== fields.sizes.length) return failure('Sizes must be unique.', 400);
      const listing = {
        name: fields.name,
        detail: fields.detail,
        image: fields.image,
        category: fields.category,
        previous: fields.previous,
        sizes: fields.sizes,
        fresh: fields.fresh,
        active: fields.active,
      };
      if (!id) {
        await tx.insert(products).values({ id: crypto.randomUUID(), price, stock, listing });
      } else {
        if (!listing.active && current.value.slides.some((s) => s.product === id))
          return failure('Remove this product from banners first.', 409);
        const [row] = await tx.select().from(products).where(eq(products.id, id)).for('update');
        if (!row || row.revision !== revision) return stale();
        await tx
          .update(products)
          .set({ price, stock, listing, revision: revision + 1 })
          .where(eq(products.id, id));
      }
    } else {
      if (input.revision !== current.revision) return stale();
      const names = [...collections, ...input.categories.map((c) => c.name)];
      if (new Set(names.map((n) => n.toLowerCase())).size !== names.length)
        return failure('Choose unique category names distinct from collections.', 400);
      const rows = await tx.select().from(products);
      if (rows.some((p) => !names.includes(p.listing.category)))
        return failure('Move all products out of this category first.', 409);
      if (
        input.slides.some(
          (s) =>
            !names.includes(s.filter) ||
            (s.product && !rows.some((p) => p.id === s.product && p.listing.active))
        )
      )
        return failure('Select an available collection and product for every banner.', 400);
      const { fee, threshold, email, phone, whatsapp, categories, slides } = input;
      await tx
        .update(settings)
        .set({
          value: { fee, threshold, email, phone, whatsapp, categories, slides },
          revision: current.revision + 1,
        })
        .where(eq(settings.id, 1));
    }
    return privateJson({ saved: true });
  });
}
