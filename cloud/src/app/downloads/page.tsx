import Link from 'next/link';
import { ShieldCheck, Monitor } from 'lucide-react';

export default function DownloadsPage() {
  return (
    <div className="min-h-screen bg-[#060b16] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060b16]/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h.01"></path><path d="M2 8.82a15 15 0 0 1 20 0"></path><path d="M5 12.859a10 10 0 0 1 14 0"></path><path d="M8.5 16.429a5 5 0 0 1 7 0"></path></svg>
            </span>
            <span className="text-lg font-bold tracking-tight">LipaRouter OS</span>
          </Link>
          <Link href="/register" className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400">Get Started</Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-4xl">Downloads</h1>
        <p className="mt-3 text-slate-400">Desktop installer availability and verified release information.</p>

        <section className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/60 p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Monitor className="h-6 w-6" />
            </span>
            <div className="flex-1">
              <h2 className="text-xl font-semibold text-white">Windows installer</h2>
              <p className="mt-1 text-sm text-slate-400">No current build is approved for distribution.</p>
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-amber-500/30 bg-amber-500/10 p-4">
            <p className="text-sm font-semibold text-amber-200">Downloads are temporarily disabled</p>
            <p className="mt-2 text-sm text-amber-100/80">
              The existing published binary was not built from the current safety fixes. The current source does not
              perform real firmware flashing or post-reboot verification, and no device is hardware-verified. We will
              not distribute that stale binary or label a simulation-only build as a complete installer.
            </p>
          </div>

          <div className="mt-6 flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Never bypass operating-system security warnings for unsigned or unverified software.
          </div>
        </section>

        <section className="mt-10">
          <h2 className="text-xl font-semibold text-white">Hardware compatibility</h2>
          <p className="mt-2 text-sm text-slate-400">
            Only verified devices are supported. Untested hardware is rejected. See the Supported Routers section for the full catalogue.
          </p>
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 p-6 text-sm text-slate-500">
            Compatibility catalogue is under development. No devices are yet marked Verified.
          </div>
        </section>
      </main>
    </div>
  );
}
