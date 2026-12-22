import { connection } from 'next/server';
import { readStore } from '@/lib/store';

export async function GET() {
  await connection();
  try {
    return Response.json(await readStore());
  } catch (error) {
    console.error('Catalog unavailable', error instanceof Error && error.name);
    return Response.json({ error: 'Catalog unavailable' }, { status: 503 });
  }
}
