import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell,
} from 'recharts';
import {
  ArrowUpRight, ArrowDownRight, AlertTriangle, RefreshCw, Trophy, CalendarDays, Gauge,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { reportsAPI } from '../../api';
import { kes, kesCompact, quantity } from '../../lib/format';

/* ---------- Settings ---------- */

const PERIODS = [
  { id: 'day',   label: 'Daily',   span: '30 days',   unit: 'day' },
  { id: 'week',  label: 'Weekly',  span: '12 weeks',  unit: 'week' },
  { id: 'month', label: 'Monthly', span: '12 months', unit: 'month' },
  { id: 'year',  label: 'Yearly',  span: '3 years',   unit: 'year' },
];

const ORANGE = '#F97316';   // revenue
const GREEN  = '#2E9B6A';   // profit
const STEEL  = '#4A6785';   // cost of goods
const RED    = '#D64535';
const GRID   = '#EEF0F2';
const AXIS   = { fontSize: 11, fill: '#6B7280' };

const PAY = {
  CASH:          { label: 'Cash',          color: '#2E9B6A' },
  MPESA:         { label: 'M-Pesa',        color: '#4A6785' },
  CREDIT:        { label: 'On credit',     color: '#F97316' },
  BANK_TRANSFER: { label: 'Bank transfer', color: '#1C1C1E' },
  CHEQUE:        { label: 'Cheque',        color: '#9CA3AF' },
};

const SORTS = [
  { id: 'revenue',  label: 'Revenue' },
  { id: 'profit',   label: 'Profit' },
  { id: 'quantity', label: 'Quantity' },
];

/* ---------- Helpers ---------- */

// Bucket keys are the first day of each bucket, as YYYY-MM-DD
function bucketLabel(key, period) {
  const d = new Date(`${key}T00:00:00`);
  if (period === 'year')  return String(d.getFullYear());
  if (period === 'month') return d.toLocaleDateString('en-KE', { month: 'short', year: '2-digit' });
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

function bucketName(key, period) {
  const d = new Date(`${key}T00:00:00`);
  if (period === 'year')  return String(d.getFullYear());
  if (period === 'month') return d.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' });
  if (period === 'week')  return `week of ${d.toLocaleDateString('en-KE', { day: 'numeric', month: 'long' })}`;
  return d.toLocaleDateString('en-KE', { weekday: 'long', day: 'numeric', month: 'long' });
}

const pct = (n) => `${Number(n || 0).toFixed(1)}%`;

/* ---------- Small pieces ---------- */

function Segmented({ value, onChange }) {
  return (
    <div className="inline-flex rounded-lg bg-brand-gray-light p-1" role="group" aria-label="Report period">
      {PERIODS.map(p => (
        <button
          key={p.id}
          onClick={() => onChange(p.id)}
          aria-pressed={value === p.id}
          className={`relative rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 ${
            value === p.id ? 'text-brand-charcoal' : 'text-brand-gray hover:text-brand-charcoal'
          }`}
        >
          {value === p.id && (
            <motion.span
              layoutId="period-pill"
              transition={{ type: 'spring', stiffness: 420, damping: 36 }}
              className="absolute inset-0 rounded-md bg-white shadow-sm"
            />
          )}
          <span className="relative">{p.label}</span>
        </button>
      ))}
    </div>
  );
}

function Delta({ current, previous, good = 'up' }) {
  if (!previous && !current) return <span className="text-xs text-brand-gray">No change</span>;
  if (!previous) return <span className="text-xs font-medium text-brand-stock">New</span>;
  const change = ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(change) < 0.05) return <span className="text-xs text-brand-gray">No change</span>;
  const up = change >= 0;
  const positive = good === 'up' ? up : !up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${positive ? 'text-brand-stock' : 'text-brand-alert'}`}>
      <Icon size={14} strokeWidth={2} />{Math.abs(change).toFixed(1)}%
    </span>
  );
}

function Kpi({ label, value, hint, children, accent, className = '' }) {
  return (
    <div className={`bg-white p-4 min-w-0 ${className}`}>
      <p className="text-xs font-medium text-brand-gray">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold leading-none truncate ${accent || 'text-brand-charcoal'}`}>{value}</p>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-brand-gray min-w-0">
        {children}
        <span className="truncate">{hint}</span>
      </div>
    </div>
  );
}

function Panel({ title, note, right, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-brand-gray-mid bg-white p-4 sm:p-5 ${className}`}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-semibold leading-tight text-brand-charcoal">{title}</h3>
          {note && <p className="mt-0.5 text-xs text-brand-gray">{note}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

function Nothing({ children }) {
  return <div className="grid h-40 place-items-center text-center text-sm text-brand-gray">{children}</div>;
}

function Bar2({ value, max, color }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="h-1.5 rounded-full bg-brand-gray-light overflow-hidden">
      <motion.div
        className="h-full rounded-full"
        style={{ background: color }}
        initial={{ width: 0 }}
        animate={{ width: `${w}%` }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
    </div>
  );
}

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const rows = [
    ['Revenue', kes(p.revenue), ORANGE],
    ['Cost of goods', kes(p.cost), STEEL],
    ['Profit', kes(p.profit), GREEN],
  ];
  return (
    <div className="rounded-lg bg-brand-charcoal px-3 py-2.5 text-xs text-white shadow-lg">
      <p className="mb-1.5 font-semibold">{p.name}</p>
      {rows.map(([name, value, color]) => (
        <p key={name} className="flex items-center justify-between gap-6">
          <span className="inline-flex items-center gap-1.5 text-gray-300">
            <span className="h-2 w-2 rounded-full" style={{ background: color }} />{name}
          </span>
          <span className="font-medium">{value}</span>
        </p>
      ))}
      <p className="mt-1.5 border-t border-white/15 pt-1.5 text-gray-300">
        {p.orders} {p.orders === 1 ? 'sale' : 'sales'} &middot; {pct(p.margin)} margin
      </p>
    </div>
  );
}

/* ---------- Page ---------- */

export default function ReportsPage() {
  const [period, setPeriod] = useState('day');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [hidden, setHidden] = useState({});
  const [sort, setSort] = useState('revenue');

  useEffect(() => {
    let live = true;
    setLoading(true);
    setFailed(false);
    reportsAPI.analytics({ period })
      .then(res => { if (live) setData(res.data); })
      .catch(() => { if (live) { setFailed(true); toast.error('Could not load the report'); } })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [period, reload]);

  const meta = PERIODS.find(p => p.id === period);

  const chart = useMemo(
    () => (data?.buckets || []).map(b => ({
      ...b,
      label: bucketLabel(b.key, data.period),
      name:  bucketName(b.key, data.period),
      margin: b.revenue > 0 ? (b.profit / b.revenue) * 100 : 0,
    })),
    [data],
  );

  const topProducts = useMemo(
    () => [...(data?.products || [])].sort((a, b) => b[sort] - a[sort]).slice(0, 8),
    [data, sort],
  );

  if (!data && loading) {
    return (
      <div className="grid h-64 place-items-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-orange border-t-transparent" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="grid h-64 place-items-center text-center">
        <div>
          <p className="text-brand-gray">The report could not be loaded.</p>
          <button className="btn-primary mt-3" onClick={() => setReload(n => n + 1)}>Try again</button>
        </div>
      </div>
    );
  }

  const t = data.totals;
  const prev = data.previous;
  const noSales = t.orders === 0;

  const costShare   = t.revenue > 0 ? Math.min(100, Math.max(0, (t.cost / t.revenue) * 100)) : 0;
  const profitShare = t.revenue > 0 ? Math.max(0, 100 - costShare) : 0;

  const best  = chart.reduce((a, b) => (b.revenue > (a?.revenue ?? -1) ? b : a), null);
  const avg   = chart.length ? t.revenue / chart.length : 0;
  const peak  = Math.max(0, ...topProducts.map(p => p[sort]));

  const cats = data.categories;
  const catChart = cats.slice(0, 6);
  const catByProfit = [...cats].sort((a, b) => b.profit - a.profit);
  const maxCatProfit = Math.max(0, ...catByProfit.map(c => c.profit));

  const payTotal = data.payments.reduce((s, p) => s + p.amount, 0);

  return (
    <div className={`space-y-5 transition-opacity duration-200 ${loading ? 'opacity-60' : 'opacity-100'}`}>

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-3xl font-bold leading-none text-brand-charcoal">Reports</h2>
          <p className="mt-1.5 text-sm text-brand-gray">
            Last {meta.span}, compared with the {meta.span} before. Sales exclude VAT.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Segmented value={period} onChange={setPeriod} />
          <button
            onClick={() => setReload(n => n + 1)}
            aria-label="Refresh report"
            className="grid h-9 w-9 place-items-center rounded-lg border border-brand-gray-mid bg-white text-brand-gray transition-colors hover:text-brand-charcoal"
          >
            <RefreshCw size={16} strokeWidth={1.75} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Key numbers */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-brand-gray-mid bg-brand-gray-mid lg:grid-cols-5">
        <Kpi label="Revenue" value={kes(t.revenue)} hint={`${kes(t.takings)} with VAT`}>
          <Delta current={t.revenue} previous={prev.revenue} />
        </Kpi>
        <Kpi label="Profit" value={kes(t.profit)} accent={t.profit < 0 ? 'text-brand-alert' : 'text-brand-stock'} hint="after cost of goods">
          <Delta current={t.profit} previous={prev.profit} />
        </Kpi>
        <Kpi label="Profit margin" value={pct(t.margin)} hint={`${pct(prev.revenue > 0 ? (prev.profit / prev.revenue) * 100 : 0)} before`} />
        <Kpi label="Sales made" value={t.orders.toLocaleString('en-KE')} hint="completed sales">
          <Delta current={t.orders} previous={prev.orders} />
        </Kpi>
        <Kpi label="Average sale" value={kes(t.avgOrder)} hint="per sale, without VAT" className="col-span-2 lg:col-span-1" />
      </div>

      {/* Revenue vs profit */}
      <Panel
        title="Revenue and profit over time"
        note="The gap between the two lines is what the goods cost you. Tap a name to hide or show it."
        right={
          <div className="flex gap-1.5">
            {[['revenue', 'Revenue', ORANGE], ['profit', 'Profit', GREEN]].map(([id, label, color]) => (
              <button
                key={id}
                onClick={() => setHidden(h => ({ ...h, [id]: !h[id] }))}
                aria-pressed={!hidden[id]}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                  hidden[id] ? 'border-brand-gray-mid text-brand-gray' : 'border-brand-gray-mid text-brand-charcoal bg-brand-gray-light'
                }`}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: hidden[id] ? '#D1D5DB' : color }} />
                {label}
              </button>
            ))}
          </div>
        }
      >
        {noSales ? (
          <Nothing>No sales in this period yet. Try a longer period.</Nothing>
        ) : (
          <>
            <div className="h-64 sm:h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chart} margin={{ top: 6, right: 8, left: -8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={ORANGE} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={ORANGE} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gPro" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={GREEN} stopOpacity={0.3} />
                      <stop offset="100%" stopColor={GREEN} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={GRID} vertical={false} />
                  <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} width={48} tickFormatter={kesCompact} />
                  <Tooltip content={<ChartTip />} cursor={{ stroke: '#9CA3AF', strokeDasharray: '3 3' }} />
                  {!hidden.revenue && (
                    <Area type="monotone" dataKey="revenue" stroke={ORANGE} strokeWidth={2.5}
                      fill="url(#gRev)" dot={false} activeDot={{ r: 4 }} />
                  )}
                  {!hidden.profit && (
                    <Area type="monotone" dataKey="profit" stroke={GREEN} strokeWidth={2.5}
                      fill="url(#gPro)" dot={false} activeDot={{ r: 4 }} />
                  )}
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Trend facts */}
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-brand-gray-mid pt-4 sm:grid-cols-3">
              {[
                [Trophy,       'Best ' + meta.unit,       best ? `${bucketName(best.key, data.period)}, ${kes(best.revenue)}` : '-'],
                [CalendarDays, 'Average per ' + meta.unit, kes(avg)],
                [Gauge,        'Revenue vs before',        t.revenue >= prev.revenue ? 'Higher than the previous period' : 'Lower than the previous period'],
              ].map(([Icon, label, value]) => (
                <div key={label} className="flex items-start gap-2.5 min-w-0">
                  <Icon size={18} strokeWidth={1.75} className="mt-0.5 flex-shrink-0 text-brand-gray" />
                  <div className="min-w-0">
                    <p className="text-xs text-brand-gray">{label}</p>
                    <p className="text-sm font-medium text-brand-charcoal">{value}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Panel>

      {/* Profit analytics */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Panel
          title="Profit analytics"
          note="Revenue is what you sell. Profit is what you keep after paying for the goods."
          className="xl:col-span-2"
        >
          {noSales ? <Nothing>No sales in this period yet.</Nothing> : (
            <div className="space-y-5">
              {/* Where each KES 100 goes */}
              <div>
                <p className="mb-2 text-sm text-brand-charcoal">
                  Out of every <span className="font-semibold">KES 100</span> you sell, about{' '}
                  <span className="font-semibold text-brand-steel">KES {costShare.toFixed(0)}</span> pays for the goods and{' '}
                  <span className={`font-semibold ${t.profit < 0 ? 'text-brand-alert' : 'text-brand-stock'}`}>
                    KES {t.profit < 0 ? `-${Math.abs(100 - costShare).toFixed(0)}` : profitShare.toFixed(0)}
                  </span>{' '}
                  is {t.profit < 0 ? 'lost' : 'profit'}.
                </p>
                <div className="flex h-3 overflow-hidden rounded-full bg-brand-gray-light" role="img"
                  aria-label={`Cost ${costShare.toFixed(0)} percent, profit ${profitShare.toFixed(0)} percent`}>
                  <motion.div className="h-full" style={{ background: STEEL }}
                    initial={{ width: 0 }} animate={{ width: `${costShare}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
                  <motion.div className="h-full" style={{ background: GREEN }}
                    initial={{ width: 0 }} animate={{ width: `${profitShare}%` }} transition={{ duration: 0.6, ease: 'easeOut', delay: 0.1 }} />
                </div>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-brand-gray">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: STEEL }} />Cost of goods {kes(t.cost)}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: GREEN }} />Profit {kes(t.profit)}</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gray-300" />VAT collected {kes(t.vat)} (not yours)</span>
                </div>
              </div>

              {data.missingCost > 0 && (
                <div className="flex items-start gap-2.5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                  <AlertTriangle size={18} strokeWidth={1.75} className="mt-0.5 flex-shrink-0" />
                  <p>
                    {data.missingCost} {data.missingCost === 1 ? 'product sold has' : 'products sold have'} no buying price,
                    so {data.missingCost === 1 ? 'its' : 'their'} profit looks higher than it is. Add the buying price on the Products page.
                  </p>
                </div>
              )}

              {/* Margin by category */}
              <div>
                <h4 className="mb-2 text-sm font-semibold text-brand-charcoal">Profit by category</h4>
                {catByProfit.length === 0 ? <Nothing>No categories yet.</Nothing> : (
                  <ul className="divide-y divide-brand-gray-light">
                    {catByProfit.slice(0, 6).map(c => (
                      <li key={c.name} className="py-2.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="truncate text-sm font-medium text-brand-charcoal">{c.name}</span>
                          <span className="flex-shrink-0 text-sm">
                            <span className={c.profit < 0 ? 'font-medium text-brand-alert' : 'font-medium text-brand-charcoal'}>{kes(c.profit)}</span>
                            <span className="ml-2 text-xs text-brand-gray">{pct(c.margin)} margin</span>
                          </span>
                        </div>
                        <div className="mt-1.5"><Bar2 value={c.profit} max={maxCatProfit} color={c.profit < 0 ? RED : GREEN} /></div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Products to watch" note="Selling at less than 10% margin, or at a loss.">
          {data.watchlist.length === 0 ? (
            <Nothing>No thin-margin products in this period.</Nothing>
          ) : (
            <ul className="divide-y divide-brand-gray-light">
              {data.watchlist.map(p => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-brand-charcoal">{p.name}</p>
                    <p className="text-xs text-brand-gray">{kes(p.revenue)} sold</p>
                  </div>
                  <div className="flex-shrink-0 text-right">
                    <p className={`text-sm font-semibold ${p.margin < 0 ? 'text-brand-alert' : 'text-amber-600'}`}>{pct(p.margin)}</p>
                    <p className="text-xs text-brand-gray">{kes(p.profit)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      {/* Top products and payments */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Panel
          title="Top-selling products"
          className="xl:col-span-2"
          right={
            <div className="inline-flex rounded-lg bg-brand-gray-light p-0.5" role="group" aria-label="Sort products by">
              {SORTS.map(s => (
                <button
                  key={s.id}
                  onClick={() => setSort(s.id)}
                  aria-pressed={sort === s.id}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    sort === s.id ? 'bg-white text-brand-charcoal shadow-sm' : 'text-brand-gray hover:text-brand-charcoal'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          }
        >
          {topProducts.length === 0 ? <Nothing>No products sold in this period.</Nothing> : (
            <ol className="divide-y divide-brand-gray-light">
              {topProducts.map((p, i) => (
                <li key={p.id} className="py-2.5">
                  <div className="flex items-baseline gap-3">
                    <span className="w-5 flex-shrink-0 text-xs text-brand-gray">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-brand-charcoal">{p.name}</p>
                      <p className="text-xs text-brand-gray">
                        {p.category} &middot; {quantity(p.quantity)} {p.unit.toLowerCase()} sold
                      </p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="text-sm font-semibold text-brand-charcoal">
                        {sort === 'quantity' ? `${quantity(p.quantity)} ${p.unit.toLowerCase()}` : kes(p[sort])}
                      </p>
                      <p className={`text-xs ${p.profit < 0 ? 'text-brand-alert' : 'text-brand-gray'}`}>
                        {kes(p.profit)} profit &middot; {pct(p.margin)}
                      </p>
                    </div>
                  </div>
                  <div className="ml-8 mt-1.5">
                    <Bar2 value={p[sort]} max={peak} color={sort === 'profit' ? GREEN : ORANGE} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <Panel title="How customers paid" note={payTotal > 0 ? `${kes(payTotal)} including VAT` : undefined}>
          {payTotal === 0 ? <Nothing>No payments in this period.</Nothing> : (
            <>
              <div className="relative h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.payments} dataKey="amount" nameKey="method" innerRadius="62%" outerRadius="92%"
                      paddingAngle={2} stroke="none">
                      {data.payments.map(p => <Cell key={p.method} fill={(PAY[p.method] || PAY.CHEQUE).color} />)}
                    </Pie>
                    <Tooltip formatter={(v, n) => [kes(v), (PAY[n] || { label: n }).label]}
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.15)' }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-2">
                {data.payments.map(p => {
                  const m = PAY[p.method] || { label: p.method, color: '#9CA3AF' };
                  return (
                    <li key={p.method} className="flex items-center justify-between gap-3 text-sm">
                      <span className="inline-flex items-center gap-2 text-brand-charcoal">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />{m.label}
                      </span>
                      <span className="text-brand-gray">
                        <span className="font-medium text-brand-charcoal">{kes(p.amount)}</span>
                        <span className="ml-2 text-xs">{Math.round((p.amount / payTotal) * 100)}%</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </Panel>
      </div>

      {/* Categories */}
      <Panel title="Best-performing categories" note="Revenue and profit for your six biggest categories.">
        {catChart.length === 0 ? <Nothing>No category sales in this period.</Nothing> : (
          <div style={{ height: Math.max(180, catChart.length * 52) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={catChart} layout="vertical" margin={{ top: 0, right: 12, left: 4, bottom: 0 }} barGap={3}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={AXIS} axisLine={false} tickLine={false} tickFormatter={kesCompact} />
                <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: '#1C1C1E' }} axisLine={false} tickLine={false} width={96} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                  formatter={(v, n) => [kes(v), n === 'revenue' ? 'Revenue' : 'Profit']}
                  contentStyle={{ fontSize: 12, borderRadius: 8, border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.15)' }} />
                <Bar dataKey="revenue" fill={ORANGE} radius={[0, 4, 4, 0]} barSize={14} />
                <Bar dataKey="profit"  fill={GREEN}  radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Panel>

      <p className="pb-2 text-xs text-brand-gray">
        Cost of goods uses each product's current buying price. If you change a buying price, profit for past sales changes too.
      </p>
    </div>
  );
}