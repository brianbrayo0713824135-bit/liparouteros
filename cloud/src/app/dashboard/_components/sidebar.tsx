'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CreditCard,
  LayoutDashboard,
  Package,
  Router as RouterIcon,
  Settings,
  Ticket,
  Users,
  Wifi,
} from 'lucide-react';

const items = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/routers', label: 'My Routers', icon: RouterIcon },
  { href: '/dashboard/customers', label: 'Customers', icon: Users },
  { href: '/dashboard/packages', label: 'Packages', icon: Package },
  { href: '/dashboard/vouchers', label: 'Vouchers', icon: Ticket },
  { href: '/dashboard/subscription', label: 'Subscription', icon: Settings },
  { href: '/settings/mpesa', label: 'M-Pesa Daraja', icon: CreditCard },
];

function isActive(pathname: string, href: string) {
  return href === '/dashboard' ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export default function DashboardSidebar() {
  const pathname = usePathname();

  return (
    <>
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 bg-slate-900/70 p-6 md:block">
        <Link href="/" className="mb-8 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <Wifi className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight">LipaRouter OS</h1>
            <p className="text-xs text-slate-400">Unified ISP Platform</p>
          </div>
        </Link>
        <nav aria-label="Dashboard navigation" className="space-y-1 text-sm">
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 ${
                  active
                    ? 'bg-emerald-500/15 font-medium text-emerald-300'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" /> {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <nav
        aria-label="Mobile dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-slate-800 bg-slate-950/95 px-2 py-2 backdrop-blur md:hidden"
      >
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-w-[4.5rem] flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] ${
                active ? 'text-emerald-300' : 'text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
}
