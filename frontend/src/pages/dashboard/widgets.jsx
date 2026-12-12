import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import {
  ShoppingCart, PackagePlus, Truck, UserPlus,
  TrendingUp, TrendingDown, Phone, CheckCircle2,
} from 'lucide-react';
import { kes, kesCompact, quantity, clock } from '../../lib/format';

// ── Shared bits ───────────────────────────────

const METHODS = {
  CASH:          { label: 'Cash',          color: '#2E9B6A' },
  MPESA:         { label: 'M-Pesa',        color: '#4A6785' },
  CREDIT:        { label: 'Credit',        color: '#F97316' },
  BANK_TRANSFER: { label: 'Bank transfer', color: '#8B6FB0' },
  CHEQUE:        { label: 'Cheque',        color: '#9CA3AF' },
  SPLIT:         { label: 'Split payment', color: '#9CA3AF' },
};

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Counts up to the target once. Skipped when the person prefers less motion.
function useCountUp(target, ms = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (prefersReducedMotion()) { setValue(target); return undefined; }
    const start = performance.now();
    let raf;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / ms);
      setValue(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

export function Panel({ title, note, action, children, className = '' }) {
  return (
    <section className={`card flex flex-col ${className}`}>
      <header className="flex items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-semibold leading-tight">{title}</h3>
          {note && <p className="text-xs text-brand-gray mt-0.5">{note}</p>}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

const ViewAll = ({ to, children = 'View all' }) => (
  <Link to={to} className="text-sm font-medium text-orange-700 hover:underline whitespace-nowrap">
    {children}
  </Link>
);

const Empty = ({ good, children }) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-8 text-sm text-brand-gray">
    {good && <CheckCircle2 size={22} className="text-brand-stock" />}
    <p className="max-w-[16rem]">{children}</p>
  </div>
);

const Bar1 = ({ pct, color = 'bg-brand-orange' }) => (
  <div className="h-1.5 rounded-full bg-brand-gray-light overflow-hidden">
    <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(2, Math.min(100, pct))}%` }} />
  </div>
);

// ── Today: the tape-measure hero ──────────────

export function TodayHero({ data, firstName, greeting, target, onTargetChange, className = '' }) {
  const revenue  = data.today.revenue;
  const shown    = useCountUp(revenue);
  const pct      = target > 0 ? Math.min(100, (revenue / target) * 100) : 0;
  const [filled, setFilled]   = useState(0);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft]     = useState('');

  // Start at zero, then slide out to the real value
  useEffect(() => {
    const id = requestAnimationFrame(() => setFilled(pct));
    return () => cancelAnimationFrame(id);
  }, [pct]);

  const yesterday = data.today.yesterdayRevenue;
  let change = null;
  if (yesterday > 0) {
    const d = ((revenue - yesterday) / yesterday) * 100;
    change = { up: d >= 0, text: `${Math.abs(d).toFixed(0)}% ${d >= 0 ? 'up' : 'down'} on yesterday` };
  }

  const remaining = Math.max(0, target - revenue);
  const saveTarget = () => {
    const n = Number(draft);
    if (n > 0) onTargetChange(Math.round(n));
    setEditing(false);
  };

  return (
    <section className={`rounded-xl bg-brand-charcoal text-white p-5 sm:p-6 ${className}`}>
      <p className="text-sm text-gray-400">{greeting}, {firstName}</p>
      <p className="mt-3 text-sm text-gray-300">Today's takings</p>
      <p className="font-display font-bold leading-none tabular-nums text-6xl sm:text-7xl mt-1">
        <span className="text-2xl sm:text-3xl font-semibold text-gray-400 mr-2">KES</span>
        {Math.round(shown).toLocaleString('en-KE')}
      </p>

      <p className="mt-3 flex items-center gap-1.5 text-sm text-gray-300">
        {change ? (
          <>
            {change.up
              ? <TrendingUp size={16} className="text-green-400" />
              : <TrendingDown size={16} className="text-red-400" />}
            {change.text}
          </>
        ) : (
          'No sales yesterday to compare with'
        )}
      </p>

      {/* The ruler: fills towards the daily target like a tape measure */}
      <div className="mt-6">
        <div
          className="relative h-10 rounded-md bg-brand-charcoal-light overflow-hidden"
          role="progressbar"
          aria-label="Progress to today's sales target"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pct)}
        >
          <div
            className="absolute inset-y-0 left-0 bg-brand-orange transition-[width] duration-[1100ms] ease-out motion-reduce:transition-none"
            style={{ width: `${filled}%` }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-2.5 opacity-60"
            style={{ backgroundImage: 'repeating-linear-gradient(to right, #fff 0 1px, transparent 1px 2%)' }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-5 opacity-80"
            style={{ backgroundImage: 'repeating-linear-gradient(to right, #fff 0 1.5px, transparent 1.5px 10%)' }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-xs text-gray-400 tabular-nums">
          {[0, 0.25, 0.5, 0.75, 1].map(p => (
            <span key={p}>{p === 0 ? '0' : kesCompact(target * p)}</span>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm">
        <p className={remaining === 0 ? 'text-green-400 font-medium' : 'text-gray-300'}>
          {remaining === 0 ? 'Target reached' : `${kes(remaining)} to reach today's target`}
        </p>

        {editing ? (
          <form
            onSubmit={(e) => { e.preventDefault(); saveTarget(); }}
            className="flex items-center gap-2"
          >
            <label className="sr-only" htmlFor="target">Daily target in KES</label>
            <input
              id="target"
              type="number"
              min="1"
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-32 rounded-md bg-brand-charcoal-light border border-brand-charcoal-mid px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-brand-orange"
            />
            <button type="submit" className="rounded-md bg-brand-orange px-3 py-1.5 text-sm font-semibold hover:bg-brand-orange-dark">
              Save target
            </button>
            <button type="button" onClick={() => setEditing(false)} className="text-gray-400 hover:text-white">
              Cancel
            </button>
          </form>
        ) : (
          <button
            onClick={() => { setDraft(String(target)); setEditing(true); }}
            className="text-gray-300 hover:text-white underline underline-offset-4 decoration-gray-500"
          >
            Daily target {kes(target)} · Change
          </button>
        )}
      </div>
    </section>
  );
}

// ── Quick actions ─────────────────────────────

const ACTIONS = [
  { to: '/pos',       icon: ShoppingCart, label: 'New sale',      roles: ['OWNER', 'MANAGER', 'CASHIER'] },
  { to: '/products',  icon: PackagePlus,  label: 'Add product',   roles: ['OWNER', 'MANAGER', 'STOREKEEPER'] },
  { to: '/suppliers', icon: Truck,        label: 'Receive stock', roles: ['OWNER', 'MANAGER', 'STOREKEEPER'] },
  { to: '/customers', icon: UserPlus,     label: 'Add customer',  roles: ['OWNER', 'MANAGER', 'CASHIER'] },
];

export function QuickActions({ role, className = '' }) {
  const items = ACTIONS.filter(a => a.roles.includes(role));
  if (items.length === 0) return null;
  return (
    <Panel title="Quick actions" className={className}>
      <div className="grid grid-cols-2 gap-3 flex-1">
        {items.map(({ to, icon: Icon, label }) => (
          <Link
            key={to}
            to={to}
            className="flex flex-col items-start justify-between gap-4 rounded-lg border border-brand-gray-mid bg-white p-4
                       transition-colors hover:border-brand-orange hover:bg-orange-50/50"
          >
            <span className="grid place-items-center w-9 h-9 rounded-lg bg-orange-100 text-orange-700">
              <Icon size={18} />
            </span>
            <span className="text-sm font-semibold">{label}</span>
          </Link>
        ))}
      </div>
    </Panel>
  );
}

// ── Key numbers ───────────────────────────────

export function KpiStrip({ data }) {
  const items = [
    {
      label: 'Sales today',
      value: data.today.salesCount,
      sub:   `${data.today.yesterdaySales} yesterday`,
      to:    '/reports',
    },
    {
      label: 'Customers owing',
      value: kes(data.owing.total),
      sub:   `${data.owing.count} customer${data.owing.count === 1 ? '' : 's'}`,
      to:    '/customers',
    },
    {
      label: 'Low on stock',
      value: data.lowStock.count,
      sub:   data.lowStock.count === 0 ? 'All above reorder level' : `item${data.lowStock.count === 1 ? '' : 's'} to reorder`,
      to:    '/products',
      alert: data.lowStock.count > 0,
    },
    {
      label: 'You owe suppliers',
      value: kes(data.suppliersOwed.total),
      sub:   `${data.suppliersOwed.count} supplier${data.suppliersOwed.count === 1 ? '' : 's'}`,
      to:    '/suppliers',
    },
  ];

  return (
    <div className="card p-0 overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px bg-brand-gray-mid">
      {items.map(item => (
        <Link
          key={item.label}
          to={item.to}
          className="bg-white p-4 sm:p-5 transition-colors hover:bg-gray-50"
        >
          <p className="text-sm text-brand-gray">{item.label}</p>
          <p className={`font-display text-2xl sm:text-3xl font-bold tabular-nums mt-1 leading-none whitespace-nowrap ${item.alert ? 'text-brand-alert' : ''}`}>
            {item.value}
          </p>
          <p className="text-xs text-brand-gray mt-1.5">{item.sub}</p>
        </Link>
      ))}
    </div>
  );
}

// ── Sales trend ───────────────────────────────

function TrendTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg bg-brand-charcoal text-white px-3 py-2 text-xs shadow-lg">
      <p className="text-gray-300">
        {new Date(`${d.date}T12:00:00`).toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short' })}
      </p>
      <p className="font-semibold text-sm tabular-nums">{kes(d.revenue)}</p>
      <p className="text-gray-300">{d.salesCount} sale{d.salesCount === 1 ? '' : 's'}</p>
    </div>
  );
}

export function TrendPanel({ trend, days, onDaysChange, className = '' }) {
  const total = trend.reduce((s, d) => s + d.revenue, 0);
  const rows = trend.map(d => {
    const when = new Date(`${d.date}T12:00:00`);
    return {
      ...d,
      label: days <= 7 ? when.toLocaleDateString('en-KE', { weekday: 'short' }) : when.getDate(),
    };
  });

  return (
    <Panel
      title="Sales over time"
      note={`${kes(total)} in the last ${days} days`}
      className={className}
      action={
        <div className="inline-flex flex-shrink-0 rounded-lg border border-brand-gray-mid p-0.5 text-sm" role="group" aria-label="Period">
          {[7, 30].map(n => (
            <button
              key={n}
              aria-pressed={days === n}
              onClick={() => onDaysChange(n)}
              className={`px-3 py-1 rounded-md font-medium whitespace-nowrap transition-colors ${
                days === n ? 'bg-brand-charcoal text-white' : 'text-brand-gray hover:text-brand-charcoal'
              }`}
            >
              {n} days
            </button>
          ))}
        </div>
      }
    >
      {total === 0 ? (
        <Empty>No sales in this period yet. Make a sale at the point of sale and it will show here.</Empty>
      ) : (
        <div className="h-60" role="img" aria-label={`Daily sales for the last ${days} days, ${kes(total)} in total`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                interval={days > 7 ? 2 : 0}
                tick={{ fontSize: 12, fill: '#6B7280' }}
              />
              <YAxis hide domain={[0, 'auto']} />
              <Tooltip cursor={{ fill: 'rgba(249,115,22,0.08)' }} content={<TrendTip />} />
              <Bar dataKey="revenue" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
                {rows.map((_, i) => (
                  <Cell key={i} fill={i === rows.length - 1 ? '#F97316' : '#FDBA74'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

// ── How customers paid ────────────────────────

export function PaymentsPanel({ payments, className = '' }) {
  const rows  = Object.entries(payments).filter(([, v]) => v > 0);
  const total = rows.reduce((s, [, v]) => s + v, 0);

  return (
    <Panel title="How customers paid" note="Today" className={className}>
      {total === 0 ? (
        <Empty>No payments yet today.</Empty>
      ) : (
        <>
          <div className="flex h-3 rounded-full overflow-hidden bg-brand-gray-light" aria-hidden="true">
            {rows.map(([m, v]) => (
              <div key={m} style={{ width: `${(v / total) * 100}%`, background: METHODS[m].color }} />
            ))}
          </div>
          <ul className="mt-4 space-y-3">
            {rows.map(([m, v]) => (
              <li key={m} className="flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: METHODS[m].color }} />
                  <span className="truncate">{METHODS[m].label}</span>
                </span>
                <span className="tabular-nums text-brand-gray whitespace-nowrap">
                  {kes(v)} <span className="text-xs">({Math.round((v / total) * 100)}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

// ── Best sellers ──────────────────────────────

export function BestSellers({ items, className = '' }) {
  const max = Math.max(1, ...items.map(i => i.revenue));
  return (
    <Panel title="Best sellers" note="Last 7 days" className={className}>
      {items.length === 0 ? (
        <Empty>Nothing sold this week yet.</Empty>
      ) : (
        <ul className="space-y-4">
          {items.map(item => (
            <li key={item.name}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-medium truncate">{item.name}</span>
                <span className="tabular-nums text-brand-gray whitespace-nowrap">
                  {quantity(item.quantity)} {item.unit.toLowerCase()}
                </span>
              </div>
              <div className="mt-1.5"><Bar1 pct={(item.revenue / max) * 100} /></div>
              <p className="text-xs text-brand-gray mt-1 tabular-nums">{kes(item.revenue)}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ── Low stock ─────────────────────────────────

export function LowStock({ lowStock, className = '' }) {
  return (
    <Panel
      title="Low on stock"
      note={lowStock.count > 6 ? `Showing 6 of ${lowStock.count}` : undefined}
      action={<ViewAll to="/products">Products</ViewAll>}
      className={className}
    >
      {lowStock.items.length === 0 ? (
        <Empty good>Everything is above its reorder level.</Empty>
      ) : (
        <ul className="space-y-4">
          {lowStock.items.map(item => {
            const out = item.quantity <= 0;
            const fill = item.reorderLevel > 0 ? (item.quantity / item.reorderLevel) * 100 : 0;
            return (
              <li key={item.id}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium truncate">{item.name}</span>
                  {out
                    ? <span className="badge-red">Out of stock</span>
                    : <span className="tabular-nums text-brand-gray whitespace-nowrap">
                        {quantity(item.quantity)} {item.unit.toLowerCase()} left
                      </span>}
                </div>
                <div className="mt-1.5"><Bar1 pct={out ? 0 : fill} color="bg-brand-alert" /></div>
                <p className="text-xs text-brand-gray mt-1">
                  Reorder at {quantity(item.reorderLevel)} · {item.branch}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

// ── Customers owing ───────────────────────────

export function Owing({ owing, className = '' }) {
  return (
    <Panel
      title="Customers owing"
      note={owing.count > 0 ? `${kes(owing.total)} from ${owing.count} customer${owing.count === 1 ? '' : 's'}` : undefined}
      action={<ViewAll to="/customers" />}
      className={className}
    >
      {owing.customers.length === 0 ? (
        <Empty good>No unpaid balances.</Empty>
      ) : (
        <ul className="divide-y divide-brand-gray-mid -my-2">
          {owing.customers.map(c => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{c.name}</p>
                <p className="text-xs text-brand-gray tabular-nums">
                  Owes {kes(c.creditBalance)}{c.creditLimit > 0 ? ` of ${kes(c.creditLimit)}` : ''}
                </p>
              </div>
              {c.phone && (
                <a
                  href={`tel:${c.phone}`}
                  className="btn-secondary !px-3 !py-1.5 flex-shrink-0"
                  aria-label={`Call ${c.name}`}
                >
                  <Phone size={14} /> Call
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ── Recent sales ──────────────────────────────

export function RecentSales({ sales, className = '' }) {
  return (
    <Panel title="Recent sales" action={<ViewAll to="/reports" />} className={className}>
      {sales.length === 0 ? (
        <Empty>No sales yet. Your latest sales will appear here.</Empty>
      ) : (
        <ul className="divide-y divide-brand-gray-mid -my-2">
          {sales.map(s => {
            const m = METHODS[s.method] || METHODS.SPLIT;
            const sameDay = new Date(s.createdAt).toDateString() === new Date().toDateString();
            return (
              <li key={s.id} className="flex items-center gap-4 py-3">
                <div className="w-16 flex-shrink-0 text-sm tabular-nums">
                  <p className="font-medium">{clock(s.createdAt)}</p>
                  {!sameDay && (
                    <p className="text-xs text-brand-gray">
                      {new Date(s.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}
                    </p>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{s.customer || 'Walk-in customer'}</p>
                  <p className="text-xs text-brand-gray truncate">
                    {s.cashier} · {s.items} item{s.items === 1 ? '' : 's'}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold tabular-nums">{kes(s.total)}</p>
                  <p className="text-xs text-brand-gray flex items-center justify-end gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: m.color }} />
                    {m.label}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

// ── Cashiers today ────────────────────────────

export function Cashiers({ cashiers, className = '' }) {
  const max = Math.max(1, ...cashiers.map(c => c.revenue));
  return (
    <Panel title="Cashiers today" className={className}>
      {cashiers.length === 0 ? (
        <Empty>No sales yet today.</Empty>
      ) : (
        <ul className="space-y-4">
          {cashiers.map(c => (
            <li key={c.name}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-medium truncate">{c.name}</span>
                <span className="tabular-nums text-brand-gray whitespace-nowrap">{kes(c.revenue)}</span>
              </div>
              <div className="mt-1.5"><Bar1 pct={(c.revenue / max) * 100} color="bg-brand-steel" /></div>
              <p className="text-xs text-brand-gray mt-1">{c.salesCount} sale{c.salesCount === 1 ? '' : 's'}</p>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ── Loading ───────────────────────────────────

export function DashboardSkeleton() {
  const block = 'rounded-xl bg-gray-200';
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading the dashboard">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className={`${block} h-72 lg:col-span-2`} />
        <div className={`${block} h-72`} />
      </div>
      <div className={`${block} h-24`} />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className={`${block} h-80 lg:col-span-2`} />
        <div className={`${block} h-80`} />
      </div>
    </div>
  );
}
