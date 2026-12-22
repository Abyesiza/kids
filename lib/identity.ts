import { createClient } from '@supabase/supabase-js';
import { eq } from 'drizzle-orm';
import { db, admins } from './db.mts';

const auth = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }
).auth;

export async function identity(request: Request) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/)?.[1];
  if (!token) return null;
  const { data, error } = await auth.getUser(token);
  if (error || !data.user?.email_confirmed_at) return null;
  const id = data.user.id;
  const [admin] = await db.select().from(admins).where(eq(admins.id, id));
  return { id, admin: !!admin };
}
export const failure = (error: string, status: number) => Response.json({ error }, { status });
export const privateJson = (value: unknown) =>
  Response.json(value, { headers: { 'Cache-Control': 'private, no-store' } });
