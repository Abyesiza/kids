import { Suspense } from 'react';
import { connection } from 'next/server';
import { readStore } from '@/lib/store';
import Storefront from './storefront';

async function LiveStore() {
  await connection();
  const initial = await readStore().catch((error) => {
    console.error('Store unavailable', error instanceof Error && error.name);
    return null;
  });
  if (initial) return <Storefront initial={initial} />;
  return (
    <main className="wrap catalog">
      <h2>Store unavailable</h2>
      <p role="alert">Please refresh to try again.</p>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <main className="wrap catalog" role="status">
          Loading Kidsnami…
        </main>
      }>
      <LiveStore />
    </Suspense>
  );
}
