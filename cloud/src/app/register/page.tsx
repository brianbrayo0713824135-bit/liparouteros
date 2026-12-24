'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Wifi } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          business_name: businessName,
          owner_name: ownerName,
          phone,
          email,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');
      router.push(data.redirect || '/dashboard');
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#060b16] px-4 py-12 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-8">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-lg font-bold">
          <Wifi className="h-5 w-5 text-emerald-400" /> LipaRouter OS
        </Link>
        <h1 className="text-center text-2xl font-semibold">Create your ISP account</h1>
        <p className="mt-1 text-center text-sm text-slate-400">Launch your isolated LipaRouter OS workspace.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <label className="block text-sm">
            ISP / Business Name
            <input className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
          </label>
          <label className="block text-sm">
            Owner Full Name
            <input className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
          </label>
          <label className="block text-sm">
            Phone Number
            <input className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" placeholder="2547XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label className="block text-sm">
            Email Address
            <input type="email" className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label className="block text-sm">
            Password (min 8 characters)
            <input type="password" minLength={8} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          <label className="block text-sm">
            Confirm Password
            <input type="password" minLength={8} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </label>

          {error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">{error}</p>}

          <button type="submit" disabled={busy} className="w-full rounded-lg bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50">
            {busy ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account? <Link href="/login" className="font-medium text-emerald-400 hover:underline">Sign In</Link>
        </p>
      </div>
    </div>
  );
}