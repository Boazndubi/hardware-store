import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import {
  AlertTriangle, CheckCircle2, ClipboardCopy, Phone, PackagePlus, SlidersHorizontal,
  Undo2, HandCoins, Truck,
} from 'lucide-react';
import { kes, quantity, clock } from '../../lib/format';
import { Panel } from './widgets';

/* ---------- Small shared bits ---------- */

const METHODS = {
  CASH:          { label: 'Cash',          color: '#2E9B6A' },
  MPESA:         { label: 'M-Pesa',        color: '#4A6785' },
  CREDIT:        { label: 'On credit',     color: '#F97316' },
  BANK_TRANSFER: { label: 'Bank transfer', color: '#8B6FB0' },
  CHEQUE:        { label: 'Cheque',        color: '#9CA3AF' },
  SPLIT:         { label: 'Split payment', color: '#9CA3AF' },
};

const row = (i) => ({
  hidden: { opacity: 0, x: -10 },
  show: { opacity: 1, x: 0, transition: { delay: 0.15 + Math.min(i, 8) * 0.03, duration: 0.3, ease: 'easeOut' } },
});

const ViewAll = ({ to, children = 'View all' }) => (
  <Link to={to} className="text-sm font-medium text-orange-700 hover:underline whitespace-nowrap">{children}</Link>
);

const Empty = ({ good, children }) => (
  <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-8 text-sm text-brand-gray">
    {good && <CheckCircle2 size={22} className="text-brand-stock" />}
    <p className="max-w-[16rem]">{children}</p>
  </div>
);

const Fill = ({ pct, color = 'bg-brand-orange' }) => (
  <div className="h-1.5 rounded-full bg-brand-gray-light overflow-hidden">
    <motion.div
      className={`h-full rounded-full ${color}`}
      variants={{
        hidden: { width: 0 },
        show: { width: `${Math.max(2, Math.min(100, pct))}%`, transition: { duration: 0.7, ease: 'easeOut', delay: 0.15 } },
      }}
    />
  </div>
);

// Small filter buttons, with a count on each
function Chips({ options, value, onChange, label }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {options.map(o => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
            value === o.id
              ? 'border-brand-charcoal bg-brand-charcoal text-white'
              : 'border-brand-gray-mid bg-white text-brand-gray hover:text-brand-charcoal'
          }`}
        >
          {o.label}{o.count != null && <span className="ml-1 opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const m = Math.floor(s / 60);
  if (s < 60) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' });
}

const unitText = (u) => (u || '').toLowerCase();

/* ---------- Recent transactions ---------- */

export function RecentTransactions({ sales, className = '' }) {
  const [filter, setFilter] = useState('ALL');
  const [showAll, setShowAll] = useState(false);

  const count = (m) => sales.filter(s => s.method === m).length;
  const options = [
    { id: 'ALL',    label: 'All',    count: sales.length },
    { id: 'MPESA',  label: 'M-Pesa', count: count('MPESA') },
    { id: 'CASH',   label: 'Cash',   count: count('CASH') },
    { id: 'CREDIT', label: 'Credit', count: count('CREDIT') },
  ];
  const list = filter === 'ALL' ? sales : sales.filter(s => s.method === filter);
  const shown = showAll ? list : list.slice(0, 8);

  return (
    <Panel
      title="Recent transactions"
      note="Latest sales across all branches"
      action={<ViewAll to="/reports" />}
      className={className}
    >
      {sales.length === 0 ? (
        <Empty>No sales yet. Your latest sales will appear here.</Empty>
      ) : (
        <>
          <Chips options={options} value={filter} onChange={(v) => { setFilter(v); setShowAll(false); }} label="Filter by payment method" />

          {list.length === 0 ? (
            <Empty>No {METHODS[filter]?.label.toLowerCase()} sales among the latest {sales.length}.</Empty>
          ) : (
            <ul key={filter} className="mt-3 divide-y divide-brand-gray-mid">
              {shown.map((s, i) => {
                const m = METHODS[s.method] || METHODS.SPLIT;
                const sameDay = new Date(s.createdAt).toDateString() === new Date().toDateString();
                const more = s.itemCount - s.items.length;
                const summary =
                  s.items.map(it => `${quantity(it.quantity)} × ${it.name}`).join(', ') +
                  (more > 0 ? ` +${more} more` : '');
                return (
                  <motion.li key={s.id} variants={row(i)} className="flex items-center gap-4 py-3">
                    <div className="w-14 flex-shrink-0 text-sm tabular-nums">
                      <p className="font-medium">{clock(s.createdAt)}</p>
                      {!sameDay && (
                        <p className="text-xs text-brand-gray">
                          {new Date(s.createdAt).toLocaleDateString('en-KE', { day: 'numeric', month: 'short' })}
                        </p>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{s.customer || 'Walk-in customer'}</p>
                      <p className="truncate text-xs text-brand-gray">{summary}</p>
                      <p className="truncate text-xs text-brand-gray/80">Served by {s.cashier}</p>
                    </div>
                    <div className="flex-shrink-0 text-right">
                      <p className="text-sm font-semibold tabular-nums">{kes(s.total)}</p>
                      <p className="flex items-center justify-end gap-1.5 text-xs text-brand-gray">
                        <span className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.label}
                      </p>
                    </div>
                  </motion.li>
                );
              })}
            </ul>
          )}

          {list.length > 8 && (
            <button
              onClick={() => setShowAll(v => !v)}
              className="mt-2 self-start text-sm font-medium text-orange-700 hover:underline"
            >
              {showAll ? 'Show fewer' : `Show all ${list.length}`}
            </button>
          )}
        </>
      )}
    </Panel>
  );
}

/* ---------- Stock alerts ---------- */

function daysText(item) {
  if (item.status === 'OUT') return item.soldPerDay > 0 ? `Sells about ${quantity(item.soldPerDay)} a day` : 'Out of stock';
  if (item.daysLeft == null) return 'No sales in the last 14 days';
  if (item.daysLeft < 1) return 'Less than a day of sales left';
  const d = Math.round(item.daysLeft);
  return `About ${d} day${d === 1 ? '' : 's'} of sales left`;
}

export function StockAlerts({ alerts, className = '' }) {
  const [tab, setTab] = useState('ALL');
  const total = alerts.outCount + alerts.lowCount;

  const options = [
    { id: 'ALL', label: 'All',          count: total },
    { id: 'OUT', label: 'Out of stock', count: alerts.outCount },
    { id: 'LOW', label: 'Running low',  count: alerts.lowCount },
  ];
  const list = tab === 'ALL' ? alerts.items : alerts.items.filter(i => i.status === tab);

  // A plain list you can paste into WhatsApp or an SMS to your supplier
  const copyList = async () => {
    const lines = list.map(i =>
      `${i.name} (${i.branch}): ${i.status === 'OUT' ? 'out of stock' : `${quantity(i.quantity)} ${unitText(i.unit)} left`}, reorder level ${quantity(i.reorderLevel)}`);
    const text = `Restock list, ${new Date().toLocaleDateString('en-KE', { day: 'numeric', month: 'long' })}\n` +
      lines.map(l => `- ${l}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Restock list copied');
    } catch {
      toast.error('Could not copy. Select and copy it by hand.');
    }
  };

  return (
    <Panel
      title="Stock alerts"
      note={total > 0 ? `${alerts.outCount} out of stock, ${alerts.lowCount} running low` : undefined}
      action={<ViewAll to="/products">Products</ViewAll>}
      className={className}
    >
      {total === 0 ? (
        <Empty good>Everything is above its reorder level.</Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Chips options={options} value={tab} onChange={setTab} label="Filter stock alerts" />
            <button
              onClick={copyList}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-700 hover:underline"
            >
              <ClipboardCopy size={14} strokeWidth={1.75} /> Copy list
            </button>
          </div>

          <ul key={tab} className="mt-3 max-h-[30rem] space-y-4 overflow-y-auto pr-1">
            {list.map((item, i) => {
              const out = item.status === 'OUT';
              const fill = item.reorderLevel > 0 ? (item.quantity / item.reorderLevel) * 100 : 0;
              return (
                <motion.li key={item.id} variants={row(i)}>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{item.name}</span>
                    {out
                      ? <span className="badge-red whitespace-nowrap">Out of stock</span>
                      : <span className="whitespace-nowrap tabular-nums text-brand-gray">
                          {quantity(item.quantity)} {unitText(item.unit)} left
                        </span>}
                  </div>
                  <div className="mt-1.5">
                    <Fill pct={out ? 0 : fill} color={item.daysLeft != null && item.daysLeft < 3 ? 'bg-brand-alert' : 'bg-amber-500'} />
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-brand-gray">
                    {item.daysLeft != null && item.daysLeft < 3 && !out && <AlertTriangle size={12} className="text-brand-alert" />}
                    {daysText(item)} &middot; reorder at {quantity(item.reorderLevel)} &middot; {item.branch}
                  </p>
                </motion.li>
              );
            })}
          </ul>
          {alerts.items.length < total && (
            <p className="mt-3 text-xs text-brand-gray">Showing the {alerts.items.length} most urgent of {total}.</p>
          )}
        </>
      )}
    </Panel>
  );
}

/* ---------- Supplier balances ---------- */

export function SupplierBalances({ data, className = '' }) {
  return (
    <Panel
      title="Suppliers to pay"
      note={data.count > 0 ? `${kes(data.total)} owed to ${data.count} supplier${data.count === 1 ? '' : 's'}` : undefined}
      action={<ViewAll to="/suppliers" />}
      className={className}
    >
      {data.suppliers.length === 0 ? (
        <Empty good>You don't owe any supplier.</Empty>
      ) : (
        <ul className="-my-2 divide-y divide-brand-gray-mid">
          {data.suppliers.map((s, i) => (
            <motion.li key={s.id} variants={row(i)} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{s.name}</p>
                <p className="text-xs tabular-nums text-brand-gray">
                  Owed {kes(s.balanceOwed)} &middot; {s.lastPaymentAt ? `last paid ${timeAgo(s.lastPaymentAt)}` : 'never paid'}
                </p>
              </div>
              {s.phone && (
                <a href={`tel:${s.phone}`} className="btn-secondary !px-3 !py-1.5 flex-shrink-0" aria-label={`Call ${s.name}`}>
                  <Phone size={14} /> Call
                </a>
              )}
            </motion.li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- Staff activity ---------- */

const ACTIVITY_ICON = {
  DELIVERY:         { icon: PackagePlus,       tint: 'bg-green-100 text-green-700' },
  ADJUSTMENT:       { icon: SlidersHorizontal, tint: 'bg-amber-100 text-amber-700' },
  RETURN:           { icon: Undo2,             tint: 'bg-blue-100 text-blue-700' },
  CUSTOMER_PAYMENT: { icon: HandCoins,         tint: 'bg-orange-100 text-orange-700' },
  SUPPLIER_PAYMENT: { icon: Truck,             tint: 'bg-gray-200 text-gray-700' },
};

function activityText(a) {
  const qty = `${quantity(Math.abs(a.quantity))} ${unitText(a.unit)}`.trim();
  switch (a.type) {
    case 'DELIVERY':         return { text: <>received {qty} of <b>{a.product}</b></>, sub: a.branch };
    case 'RETURN':           return { text: <>took back {qty} of <b>{a.product}</b></>, sub: a.branch };
    case 'ADJUSTMENT':       return {
      text: <>changed <b>{a.product}</b> by {a.quantity > 0 ? '+' : '-'}{quantity(Math.abs(a.quantity))}</>,
      sub: [a.reason, a.branch].filter(Boolean).join(' · '),
    };
    case 'CUSTOMER_PAYMENT': return { text: <>received {kes(a.amount)} from <b>{a.customer}</b></>, sub: (METHODS[a.method] || {}).label };
    case 'SUPPLIER_PAYMENT': return { text: <>paid <b>{a.supplier}</b> {kes(a.amount)}</>, sub: (METHODS[a.method] || {}).label };
    default:                 return { text: <>did something</>, sub: '' };
  }
}

export function ActivityFeed({ items, className = '' }) {
  return (
    <Panel title="Recent activity" note="Stock changes and payments handled by your staff" className={className}>
      {items.length === 0 ? (
        <Empty>Stock changes and payments will show here.</Empty>
      ) : (
        <ul className="-my-2 divide-y divide-brand-gray-mid">
          {items.map((a, i) => {
            const meta = ACTIVITY_ICON[a.type] || ACTIVITY_ICON.ADJUSTMENT;
            const Icon = meta.icon;
            const { text, sub } = activityText(a);
            return (
              <motion.li key={a.id} variants={row(i)} className="flex items-start gap-3 py-3">
                <span className={`mt-0.5 grid h-8 w-8 flex-shrink-0 place-items-center rounded-full ${meta.tint}`}>
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm"><span className="font-medium">{a.who}</span> {text}</p>
                  {sub && <p className="truncate text-xs text-brand-gray">{sub}</p>}
                </div>
                <span className="flex-shrink-0 text-xs text-brand-gray">{timeAgo(a.at)}</span>
              </motion.li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

/* ---------- Loading and error states ---------- */

export function OpsSkeleton() {
  const block = 'rounded-xl bg-gray-200';
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true" aria-label="Loading more of the dashboard">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className={`${block} h-80 lg:col-span-2`} />
        <div className={`${block} h-80`} />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <div className={`${block} h-56`} /><div className={`${block} h-56`} /><div className={`${block} h-56`} />
      </div>
    </div>
  );
}

export function OpsUnavailable({ onRetry }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-brand-gray">
        Recent transactions, stock alerts and staff activity could not be loaded.
      </p>
      <button className="btn-secondary" onClick={onRetry}>Try again</button>
    </div>
  );
}