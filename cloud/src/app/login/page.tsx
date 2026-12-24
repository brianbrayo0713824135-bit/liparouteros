'use client';

import { Suspense, useState, useTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { loginAction } from './actions';
import Link from 'next/link';
import { Wifi } from 'lucide-react';

function LoginForm() {
  const [error, setError] = useState('');
  const [isPending, startTransition] = useTransition();
  const params = useSearchParams();
  const next = params.get('next') || '/dashboard';

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    const formData = new FormData(e.currentTarget);
    formData.set('next', next);
    startTransition(async () => {
      const result = await loginAction(formData);
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060b16] px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-lg font-bold">
          <Wifi className="h-5 w-5 text-emerald-400" /> LipaRouter OS
        </Link>
        <h1 className="text-center text-2xl font-semibold">Sign in to your ISP</h1>
        <p className="mt-1 text-center text-sm text-slate-400">Access your LipaRouter OS control center.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm">
            Email Address
            <input name="email" type="email" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" required />
          </label>
          <label className="block text-sm">
            Password
            <input name="password" type="password" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" required />
          </label>

          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">{error}</p>}

          <button type="submit" disabled={isPending} className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50">
            {isPending ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          New ISP? <Link href="/register" className="font-medium text-emerald-400 hover:underline">Get Started</Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center bg-[#060b16] text-slate-400">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}