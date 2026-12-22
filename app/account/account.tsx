'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import useSWR from 'swr';
import { auth, privateRequest } from '@/lib/browser';
import type { Order } from '@/lib/catalog.mts';
import Dashboard, { Orders } from './dashboard';
import './account.css';

export default function Account({ admin = false }: { admin?: boolean }) {
  const [session, setSession] = useState<Session | null>();
  const [mode, setMode] = useState<'Sign in' | 'Create account' | 'Reset password' | 'Set password'>(
    'Sign in'
  );
  const [message, notify] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const { data } = auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === 'PASSWORD_RECOVERY') setMode('Set password');
      if (event === 'SIGNED_OUT') setMode('Sign in');
    });
    return () => data.subscription.unsubscribe();
  }, []);
  const { data, error, isLoading } = useSWR<{ admin: boolean; orders: Order[] }>(
    session && !admin ? ['account', session.user.id] : null,
    () => privateRequest('/api/account'),
    { shouldRetryOnError: false }
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim(),
      password = String(form.get('password'));
    setBusy(true);
    notify('');
    try {
      if (mode === 'Reset password') {
        const { error } = await auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/account`,
        });
        if (error) throw error;
        notify('Check your inbox for the password reset link.');
      } else if (mode === 'Set password') {
        const { error } = await auth.updateUser({ password });
        if (error) throw error;
        setMode('Sign in');
        notify('Password changed.');
      } else if (mode === 'Create account') {
        const { error, data } = await auth.signUp({
          email,
          password,
          options: { emailRedirectTo: 'https://kidsstore-three.vercel.app/account' },
        });
        if (error) throw error;
        if (!data.session) notify('Check your email to confirm your account, then sign in.');
      } else {
        const { error } = await auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={`account wrap ${admin && session ? 'admin-account' : ''}`}>
      <div className="heading account-top">
        <Link href="/" className="logo">
          kidsnami
        </Link>
        <Link href="/">Back to store</Link>
        {session && (
          <button
            onClick={async () => {
              const { error } = await auth.signOut({ scope: 'local' });
              notify(error?.message ?? '');
            }}>
            Sign out
          </button>
        )}
      </div>
      {message && <p role="status">{message}</p>}
      {session === undefined ? (
        <p>Loading account…</p>
      ) : !session || mode === 'Set password' ? (
        <form className="auth-form sheet" onSubmit={submit}>
          <small>{admin ? 'Store administration' : 'Customer account'}</small>
          <h2>{mode}</h2>
          {mode !== 'Set password' && (
            <label>
              Email
              <input required type="email" name="email" autoComplete="email" />
            </label>
          )}
          {mode !== 'Reset password' && (
            <label>
              Password
              <input
                required
                minLength={mode === 'Sign in' ? 1 : 8}
                type="password"
                name="password"
                autoComplete={mode === 'Sign in' ? 'current-password' : 'new-password'}
              />
            </label>
          )}
          <button className="primary" disabled={busy}>
            {busy ? 'Please wait…' : mode}
          </button>
          {mode === 'Sign in' ? (
            <>
              {!admin && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('Create account');
                    notify('');
                  }}>
                  Create account
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMode('Reset password');
                  notify('');
                }}>
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('Sign in');
                notify('');
              }}>
              Back to sign in
            </button>
          )}
        </form>
      ) : admin ? (
        <Dashboard key={session.user.id} user={session.user.id} />
      ) : (
        <>
          <div className="heading">
            <h2>My orders</h2>
            {data?.admin && (
              <Link className="primary" href="/admin">
                Store admin
              </Link>
            )}
          </div>
          <p>{session.user.email}</p>
          {error && <p role="alert">{error.message}</p>}
          {isLoading && <p>Loading your orders…</p>}
          {data && <Orders orders={data.orders} />}
        </>
      )}
    </main>
  );
}
