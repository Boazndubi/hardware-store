import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { reportsAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { greeting, clock } from '../../lib/format';
import {
  TodayHero, QuickActions, KpiStrip, TrendPanel, PaymentsPanel,
  BestSellers, LowStock, Owing, RecentSales, Cashiers, DashboardSkeleton, stagger,
} from './widgets';
import {
  RecentTransactions, StockAlerts, SupplierBalances, ActivityFeed, OpsSkeleton, OpsUnavailable,
} from './panels';

// Only these roles are allowed to see sales figures (the API enforces it too)
const REPORT_ROLES = ['OWNER', 'MANAGER', 'ACCOUNTANT'];

const TARGET_KEY     = 'hw.dailyTarget';
const DEFAULT_TARGET = 50000;
const REFRESH_MS     = 60000; // the dashboard refreshes itself every minute while it is open

const readTarget = () => {
  try {
    const v = Number(localStorage.getItem(TARGET_KEY));
    return v > 0 ? v : DEFAULT_TARGET;
  } catch {
    return DEFAULT_TARGET;
  }
};

export default function DashboardPage() {
  const { user } = useAuth();
  const canSeeReports = REPORT_ROLES.includes(user?.role);
  const firstName = (user?.name || '').split(' ')[0];

  const [data, setData]       = useState(null);
  const [ops, setOps]         = useState(undefined); // undefined = loading, null = could not load
  const [failed, setFailed]   = useState(false);
  const [days, setDays]       = useState(7);
  const [tick, setTick]       = useState(0);          // bump to reload everything
  const [updated, setUpdated] = useState(null);
  const [busy, setBusy]       = useState(false);
  const [target, setTarget]   = useState(readTarget);

  // Main numbers
  useEffect(() => {
    if (!canSeeReports) return undefined;
    let live = true;
    setFailed(false);
    setBusy(true);
    reportsAPI.overview({ days })
      .then(res => { if (live) { setData(res.data); setUpdated(new Date()); } })
      .catch(() => { if (live) setFailed(true); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [days, tick, canSeeReports]);

  // Transactions, stock alerts, supplier balances, activity
  useEffect(() => {
    if (!canSeeReports) return undefined;
    let live = true;
    reportsAPI.operations()
      .then(res => { if (live) setOps(res.data); })
      .catch(() => { if (live) setOps(prev => prev ?? null); }); // keep what we had if a refresh fails
    return () => { live = false; };
  }, [tick, canSeeReports]);

  // Refresh by itself, but only while the tab is on screen
  useEffect(() => {
    if (!canSeeReports) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') setTick(n => n + 1);
    }, REFRESH_MS);
    return () => clearInterval(id);
  }, [canSeeReports]);

  const changeTarget = (n) => {
    setTarget(n);
    try { localStorage.setItem(TARGET_KEY, String(n)); } catch { /* private mode: keep it in memory */ }
  };

  // Cashiers and storekeepers: a simple welcome with the actions they need
  if (!canSeeReports) {
    return (
      <motion.div className="max-w-3xl space-y-4" variants={stagger} initial="hidden" animate="show">
        <div>
          <h2 className="font-display text-3xl font-bold">{greeting()}, {firstName}</h2>
          <p className="text-sm text-brand-gray mt-1">
            Sales figures are shown to owners, managers and accountants.
          </p>
        </div>
        <QuickActions role={user?.role} />
      </motion.div>
    );
  }

  if (failed && !data) {
    return (
      <div className="card max-w-lg mx-auto text-center py-10">
        <h2 className="font-display text-xl font-semibold">Couldn't load the dashboard</h2>
        <p className="text-sm text-brand-gray mt-2">
          Check your internet connection, then try again.
        </p>
        <button className="btn-primary mt-5" onClick={() => setTick(n => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!data) return <DashboardSkeleton />;

  return (
    <motion.div className="space-y-4" variants={stagger} initial="hidden" animate="show">
      {/* Freshness */}
      <div className="flex items-center justify-end gap-2 text-xs text-brand-gray">
        {updated && <span>Updated {clock(updated.toISOString())}</span>}
        <button
          onClick={() => setTick(n => n + 1)}
          aria-label="Refresh the dashboard"
          className="grid h-7 w-7 place-items-center rounded-md border border-brand-gray-mid bg-white transition-colors hover:text-brand-charcoal"
        >
          <RefreshCw size={14} strokeWidth={1.75} className={busy ? 'animate-spin' : ''} />
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <TodayHero
          className="lg:col-span-2"
          data={data}
          firstName={firstName}
          greeting={greeting()}
          target={target}
          onTargetChange={changeTarget}
        />
        <QuickActions role={user?.role} />
      </div>

      <KpiStrip data={data} />

      <div className="grid gap-4 lg:grid-cols-3">
        <TrendPanel className="lg:col-span-2" trend={data.trend} days={days} onDaysChange={setDays} />
        <PaymentsPanel payments={data.today.payments} />
      </div>

      {/* Day-to-day: recent transactions and stock alerts come first */}
      {ops === undefined && <OpsSkeleton />}

      {ops === null && (
        <>
          <OpsUnavailable onRetry={() => setTick(n => n + 1)} />
          <div className="grid gap-4 lg:grid-cols-3">
            <RecentSales className="lg:col-span-2" sales={data.recentSales} />
            <LowStock lowStock={data.lowStock} />
          </div>
        </>
      )}

      {ops && (
        <div className="grid gap-4 lg:grid-cols-3">
          <RecentTransactions className="lg:col-span-2" sales={ops.recentTransactions} />
          <StockAlerts alerts={ops.stockAlerts} />
        </div>
      )}

      {ops !== undefined && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <BestSellers items={data.bestSellers} />
          <Owing owing={data.owing} />
          {ops && <SupplierBalances data={ops.supplierBalances} />}
        </div>
      )}

      {ops !== undefined && (
        <div className="grid gap-4 lg:grid-cols-3">
          {ops && <ActivityFeed className="lg:col-span-2" items={ops.activity} />}
          <Cashiers cashiers={data.cashiers} />
        </div>
      )}
    </motion.div>
  );
}