'use client';

import { useState } from 'react';
import DashboardSidebar from '../../dashboard/_components/sidebar';

export default function MpesaSettingsPage() {
  const [organizationId, setOrganizationId] = useState('');
  const [label, setLabel] = useState('Default M-Pesa');
  const [environment, setEnvironment] = useState<'sandbox' | 'production'>('sandbox');
  const [transactionType, setTransactionType] = useState<'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline'>(
    'CustomerPayBillOnline'
  );
  const [shortcode, setShortcode] = useState('');
  const [consumerKey, setConsumerKey] = useState('');
  const [consumerSecret, setConsumerSecret] = useState('');
  const [passkey, setPasskey] = useState('');
  const [savedId, setSavedId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setStatus('Saving encrypted configuration…');
    try {
      const res = await fetch('/api/settings/mpesa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          organization_id: organizationId,
          label,
          environment,
          transaction_type: transactionType,
          shortcode,
          consumer_key: consumerKey,
          consumer_secret: consumerSecret,
          passkey,
          is_default: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setSavedId(data.configuration?.id ?? null);
      setStatus(`Saved! Callback URL: ${data.callback_url}`);
      setConsumerSecret('');
      setPasskey('');
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  async function handleTestOAuth() {
    if (!savedId || !organizationId) {
      setStatus('Save a configuration first before testing OAuth credentials.');
      return;
    }
    setBusy(true);
    setStatus('Testing Daraja OAuth credentials…');
    try {
      const res = await fetch('/api/settings/mpesa/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organization_id: organizationId, configuration_id: savedId }),
      });
      const data = await res.json();
      setStatus(data.message || data.error || 'Test completed.');
    } catch (err) {
      setStatus(`Error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <DashboardSidebar />
      <main className="mx-auto max-w-2xl flex-1 p-6 pb-24 md:p-8">
      <h1 className="text-2xl font-semibold">Settings &rsaquo; Payment Integrations &rsaquo; M-Pesa Daraja</h1>
      <p className="mt-1 text-sm text-slate-400">
        Configure your ISP&apos;s own PayBill or Till credentials. Secrets are encrypted at rest with AES-256-GCM and
        never returned in plaintext.
      </p>

      <form onSubmit={handleSave} className="mt-6 space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
        <label className="block text-sm">
          Organization ID (UUID)
          <input
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={organizationId}
            onChange={(e) => setOrganizationId(e.target.value)}
            required
          />
        </label>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            Label
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              required
            />
          </label>
          <label className="block text-sm">
            Environment
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as 'sandbox' | 'production')}
            >
              <option value="sandbox">Sandbox</option>
              <option value="production">Production</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            Transaction Type
            <select
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              value={transactionType}
              onChange={(e) =>
                setTransactionType(e.target.value as 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline')
              }
            >
              <option value="CustomerPayBillOnline">PayBill</option>
              <option value="CustomerBuyGoodsOnline">Buy Goods (Till)</option>
            </select>
          </label>
          <label className="block text-sm">
            Business Shortcode
            <input
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
              value={shortcode}
              onChange={(e) => setShortcode(e.target.value)}
              required
            />
          </label>
        </div>
        <label className="block text-sm">
          Consumer Key
          <input
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={consumerKey}
            onChange={(e) => setConsumerKey(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          Consumer Secret
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={consumerSecret}
            onChange={(e) => setConsumerSecret(e.target.value)}
            required
          />
        </label>
        <label className="block text-sm">
          Lipa Na M-Pesa Online Passkey
          <input
            type="password"
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2"
            value={passkey}
            onChange={(e) => setPasskey(e.target.value)}
            required
          />
        </label>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
          >
            Save Configuration
          </button>
          <button
            type="button"
            disabled={busy || !savedId}
            onClick={handleTestOAuth}
            className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
          >
            Test Credentials (OAuth)
          </button>
        </div>
      </form>

      {status && (
        <p className="mt-4 rounded-lg border border-slate-800 bg-slate-900 p-3 text-sm text-emerald-300">{status}</p>
      )}
      </main>
    </div>
  );
}
