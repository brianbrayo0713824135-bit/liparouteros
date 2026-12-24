import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CreditCard,
  Globe,
  Router,
  ShieldCheck,
  Ticket,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';

const features = [
  { icon: Router, title: 'Universal OpenWrt Management', desc: 'Onboard compatible routers with hardware detection, safe backups, and outbound HTTPS sync.' },
  { icon: CreditCard, title: 'Self-Service M-Pesa Daraja', desc: 'Each ISP connects its own PayBill or Till with AES-256-GCM encrypted credentials and verified callbacks.' },
  { icon: Users, title: 'Customers, Hotspot & PPPoE', desc: 'Manage subscriber accounts, MAC bindings, packages, expiry dates, and bandwidth policies.' },
  { icon: Ticket, title: 'Vouchers & Offline Cache', desc: 'Generate bulk alphanumeric vouchers and keep authenticating locally when internet drops.' },
  { icon: Zap, title: 'Captive Portal & Speed Control', desc: 'Deliver branded login portals and enforce download/upload limits and data quotas on the router.' },
  { icon: BarChart3, title: 'Revenue & Fleet Analytics', desc: 'Real PostgreSQL reporting for daily, weekly, and monthly collections across all your routers.' },
];

const steps = [
  { num: '01', title: 'Register your ISP', desc: 'Create your isolated organization account in under a minute.' },
  { num: '02', title: 'Connect M-Pesa Daraja', desc: 'Add your own PayBill or Till credentials and test OAuth right from Settings.' },
  { num: '03', title: 'Deploy a router', desc: 'Use the compatibility-checked wizard to pair your OpenWrt router securely.' },
  { num: '04', title: 'Start billing', desc: 'Create packages, generate vouchers, and monitor live sessions from one control center.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#060b16] text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060b16]/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <Wifi className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight">LipaRouter OS</span>
          </Link>
          <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#how-it-works" className="hover:text-white">How It Works</a>
            <a href="#routers" className="hover:text-white">Supported Routers</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
            <Link href="/downloads" className="hover:text-white">Downloads</Link>
          </nav>
          <div className="flex items-center gap-3">
            <Link href="/login" className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-200 hover:text-white">
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div className="mx-auto max-w-7xl px-6 py-24 text-center md:py-32">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" /> Multi-tenant ISP operating system for OpenWrt &amp; M-Pesa
            </div>
            <h1 className="mx-auto max-w-4xl text-4xl font-bold tracking-tight text-white md:text-6xl">
              Run Your ISP. Manage Every Connection.{' '}
              <span className="bg-gradient-to-r from-emerald-400 to-cyan-400 bg-clip-text text-transparent">
                From One Platform.
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base text-slate-400 md:text-lg">
              LipaRouter OS unifies router management, captive portals, vouchers, hotspot billing, PPPoE, and
              self-service M-Pesa Daraja payments in one secure operating system.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/downloads"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Download Installer
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-6 py-20">
          <div className="mb-12 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white">Everything your ISP needs</h2>
            <p className="mt-3 text-slate-400">Built as one unified product — online control plane and local OpenWrt agent.</p>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
                  <f.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold text-white">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-400">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="border-y border-slate-800/70 bg-slate-950/60">
          <div className="mx-auto max-w-7xl px-6 py-20">
            <h2 className="mb-12 text-center text-3xl font-bold tracking-tight text-white">How It Works</h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-4">
              {steps.map((s) => (
                <div key={s.num} className="rounded-2xl border border-slate-800 bg-slate-900/50 p-6">
                  <span className="font-mono text-xs font-bold text-cyan-400">{s.num}</span>
                  <h3 className="mt-2 text-base font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-400">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="routers" className="mx-auto max-w-7xl px-6 py-20">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-8 md:p-12">
            <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <Globe className="h-4 w-4" /> Hardware Compatibility
                </div>
                <h2 className="mt-2 text-2xl font-bold text-white md:text-3xl">Universal OpenWrt architecture</h2>
                <p className="mt-3 text-sm text-slate-400">
                  LipaRouter OS inspects hardware resources, CPU architecture, flash, and RAM before installation,
                  recommending the right profile (LITE, STANDARD, or ADVANCED). Only physically tested devices are
                  marked Verified; all other targets remain clearly labeled Under Investigation.
                </p>
              </div>
              <Link
                href="/register"
                className="inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20"
              >
                Open Deployment Wizard
              </Link>
            </div>
          </div>
        </section>

        <section id="pricing" className="border-t border-slate-800/70 bg-slate-950/60">
          <div className="mx-auto max-w-4xl px-6 py-20 text-center">
            <h2 className="text-3xl font-bold tracking-tight text-white">Simple SaaS plans for growing ISPs</h2>
            <p className="mt-3 text-slate-400">
              Platform subscription billing is kept strictly separate from your customers&apos; M-Pesa internet payments.
              Your customer collections go directly to your own PayBill or Till.
            </p>
            <div className="mt-8">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Create Your ISP Account <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-4xl px-6 py-20">
          <h2 className="mb-8 text-center text-2xl font-bold text-white">Frequently Asked Questions</h2>
          <div className="space-y-4">
            {[
              { q: 'Where do customer M-Pesa payments go?', a: 'Directly to your ISP’s own configured PayBill or Till number. Each organization stores its own AES-256-GCM encrypted Daraja credentials.' },
              { q: 'What happens if a router loses internet?', a: 'Local captive portal login, cached voucher authentication, speed enforcement, and event queueing continue on the router and sync automatically when internet returns.' },
              { q: 'Is each ISP’s data isolated?', a: 'Yes. Every organization has its own tenant scope across customers, routers, packages, vouchers, transactions, and Daraja credentials.' },
            ].map((item) => (
              <div key={item.q} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
                <h3 className="font-semibold text-white">{item.q}</h3>
                <p className="mt-1.5 text-sm text-slate-400">{item.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800 bg-[#050912] py-10 text-sm text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <Wifi className="h-4 w-4 text-emerald-400" /> LipaRouter OS
          </div>
          <div className="flex flex-wrap gap-6">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#routers" className="hover:text-white">Supported Routers</a>
            <Link href="/login" className="hover:text-white">Sign In</Link>
            <Link href="/register" className="hover:text-white">Get Started</Link>
          </div>
          <p className="text-xs text-slate-500">&copy; {new Date().getFullYear()} LipaRouter OS. Unified ISP Platform.</p>
        </div>
      </footer>
    </div>
  );
}
