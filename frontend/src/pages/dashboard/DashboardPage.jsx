import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { reportsAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { greeting } from '../../lib/format';
import {
  TodayHero, QuickActions, KpiStrip, TrendPanel, PaymentsPanel,
  BestSellers, LowStock, Owing, RecentSales, Cashiers, DashboardSkeleton, stagger,
} from './widgets';

// Only these roles are allowed to see sales figures (the API enforces it too)
const REPORT_ROLES = ['OWNER', 'MANAGER', 'ACCOUNTANT'];

const TARGET_KEY     = 'hw.dailyTarget';
const DEFAULT_TARGET = 50000;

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
  const [failed, setFailed]   = useState(false);
  const [days, setDays]       = useState(7);
  const [attempt, setAttempt] = useState(0);
  const [target, setTarget]   = useState(readTarget);

  useEffect(() => {
    if (!canSeeReports) return undefined;
    let live = true;
    setFailed(false);
    reportsAPI.overview({ days })
      .then(res => { if (live) setData(res.data); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [days, attempt, canSeeReports]);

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
        <button className="btn-primary mt-5" onClick={() => setAttempt(n => n + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!data) return <DashboardSkeleton />;

  return (
    <motion.div className="space-y-4" variants={stagger} initial="hidden" animate="show">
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

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <BestSellers items={data.bestSellers} />
        <LowStock lowStock={data.lowStock} />
        <Owing owing={data.owing} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <RecentSales className="lg:col-span-2" sales={data.recentSales} />
        <Cashiers cashiers={data.cashiers} />
      </div>
    </motion.div>
  );
}
