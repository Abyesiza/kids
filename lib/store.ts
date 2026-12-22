import { eq } from 'drizzle-orm';
import { db, products, settings } from './db.mts';
import type { Store } from './catalog.mts';

export async function readStore(admin = false): Promise<Store> {
  const [rows, [config]] = await Promise.all([
    db.select().from(products).orderBy(products.id),
    db.select().from(settings).where(eq(settings.id, 1)),
  ]);
  if (!config) throw new Error('Store is not configured');
  return {
    settings: config.value,
    revision: config.revision,
    products: rows.flatMap(({ listing, ...row }) =>
      admin || listing.active ? [{ ...listing, ...row }] : []
    ),
  };
}
