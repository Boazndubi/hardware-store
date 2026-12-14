// Sales analytics: pure functions, no database access.
// The controller fetches the sales and hands them to buildAnalytics().
//
// Money rules used here:
//   Revenue = sales EXCLUDING VAT (VAT belongs to KRA, not to the business)
//   Cost    = quantity sold x the product's buying price
//   Profit  = Revenue - Cost
//
// All dates follow Kenya time (UTC+3, no daylight saving).

const DAY_MS = 24 * 60 * 60 * 1000;
const KENYA_OFFSET_MS = 3 * 60 * 60 * 1000;

// How many buckets (days, weeks, months or years) each period shows
export const PERIOD_BUCKETS = { day: 30, week: 12, month: 12, year: 3 };

const num    = (v) => parseFloat(v ?? 0) || 0;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const kenya  = (ts) => new Date(ts + KENYA_OFFSET_MS); // read with getUTC* methods
const startOfDay = (ts) => Math.floor((ts + KENYA_OFFSET_MS) / DAY_MS) * DAY_MS - KENYA_OFFSET_MS;
const keyOf = (start) => kenya(start).toISOString().slice(0, 10); // start date, YYYY-MM-DD

// Start (midnight Kenya time) of the bucket that contains this moment
export function bucketStart(ts, period) {
  const d = kenya(ts);
  if (period === 'week') {
    const sinceMonday = (d.getUTCDay() + 6) % 7;
    return startOfDay(ts) - sinceMonday * DAY_MS;
  }
  if (period === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - KENYA_OFFSET_MS;
  if (period === 'year')  return Date.UTC(d.getUTCFullYear(), 0, 1) - KENYA_OFFSET_MS;
  return startOfDay(ts);
}

function stepBucket(start, period, direction) {
  const d = kenya(start);
  if (period === 'week')  return start + direction * 7 * DAY_MS;
  if (period === 'month') return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + direction, 1) - KENYA_OFFSET_MS;
  if (period === 'year')  return Date.UTC(d.getUTCFullYear() + direction, 0, 1) - KENYA_OFFSET_MS;
  return start + direction * DAY_MS;
}

// The window we report on, and the equally long one before it (for comparison)
export function windowFor(now, period) {
  const count = PERIOD_BUCKETS[period];
  const last  = bucketStart(now, period);
  let start = last;
  for (let i = 1; i < count; i++) start = stepBucket(start, period, -1);
  let prevStart = start;
  for (let i = 0; i < count; i++) prevStart = stepBucket(prevStart, period, -1);
  return { start, end: stepBucket(last, period, 1), prevStart };
}

export function buildAnalytics(sales, { period = 'day', now = Date.now() } = {}) {
  if (!PERIOD_BUCKETS[period]) period = 'day';
  const { start, end, prevStart } = windowFor(now, period);

  // Empty buckets, so quiet days still show on the chart
  const buckets = new Map();
  for (let s = start; s < end; s = stepBucket(s, period, 1)) {
    buckets.set(keyOf(s), { key: keyOf(s), revenue: 0, cost: 0, profit: 0, orders: 0 });
  }

  const totals   = { revenue: 0, cost: 0, profit: 0, vat: 0, takings: 0, orders: 0 };
  const previous = { revenue: 0, cost: 0, profit: 0, orders: 0 };
  const payments = new Map();
  const products = new Map();
  const categories = new Map();
  const noCostProducts = new Set();

  for (const sale of sales) {
    const t = new Date(sale.createdAt).getTime();
    const inCurrent  = t >= start && t < end;
    const inPrevious = !inCurrent && t >= prevStart && t < start;
    if (!inCurrent && !inPrevious) continue;

    const net = num(sale.subtotal); // sales excluding VAT, after any cart discount
    const items = sale.saleItems || [];
    const itemsTotal = items.reduce((sum, i) => sum + num(i.total), 0);
    const factor = itemsTotal > 0 ? net / itemsTotal : 0; // spreads the cart discount over the items

    let saleCost = 0;
    const lines = items.map((item) => {
      const p = item.product || {};
      const lineRevenue = num(item.total) * factor;
      const lineCost    = num(item.quantity) * num(p.buyingPrice);
      saleCost += lineCost;
      return { item, p, lineRevenue, lineCost };
    });
    const saleProfit = net - saleCost;

    if (inPrevious) {
      previous.revenue += net;
      previous.cost    += saleCost;
      previous.profit  += saleProfit;
      previous.orders  += 1;
      continue;
    }

    totals.revenue += net;
    totals.cost    += saleCost;
    totals.profit  += saleProfit;
    totals.vat     += num(sale.vatAmount);
    totals.takings += num(sale.total);
    totals.orders  += 1;

    const bucket = buckets.get(keyOf(bucketStart(t, period)));
    if (bucket) {
      bucket.revenue += net;
      bucket.cost    += saleCost;
      bucket.profit  += saleProfit;
      bucket.orders  += 1;
    }

    for (const pay of sale.payments || []) {
      const row = payments.get(pay.method) || { method: pay.method, amount: 0, count: 0 };
      row.amount += num(pay.amount);
      row.count  += 1;
      payments.set(pay.method, row);
    }

    for (const { item, p, lineRevenue, lineCost } of lines) {
      if (num(p.buyingPrice) === 0 && p.id) noCostProducts.add(p.id);

      const pid = p.id || p.name || 'unknown';
      const prod = products.get(pid) || {
        id: pid, name: p.name || 'Unknown product', unit: p.unit || '',
        category: p.category?.name || 'Uncategorized',
        quantity: 0, revenue: 0, cost: 0, profit: 0,
      };
      prod.quantity += num(item.quantity);
      prod.revenue  += lineRevenue;
      prod.cost     += lineCost;
      prod.profit   += lineRevenue - lineCost;
      products.set(pid, prod);

      const cat = categories.get(prod.category) || { name: prod.category, revenue: 0, cost: 0, profit: 0, quantity: 0 };
      cat.revenue  += lineRevenue;
      cat.cost     += lineCost;
      cat.profit   += lineRevenue - lineCost;
      cat.quantity += num(item.quantity);
      categories.set(prod.category, cat);
    }
  }

  const margin = (profit, revenue) => (revenue > 0 ? Math.round((profit / revenue) * 1000) / 10 : 0);
  const finish = (row) => ({
    ...row,
    revenue: round2(row.revenue),
    cost:    round2(row.cost),
    profit:  round2(row.profit),
    margin:  margin(row.profit, row.revenue),
  });

  const productList = [...products.values()].map(finish).sort((a, b) => b.revenue - a.revenue);

  return {
    period,
    from: keyOf(start),
    to:   keyOf(end - DAY_MS),
    buckets: [...buckets.values()].map(finish),
    totals: {
      ...finish(totals),
      vat:        round2(totals.vat),
      takings:    round2(totals.takings),
      orders:     totals.orders,
      avgOrder:   totals.orders > 0 ? round2(totals.revenue / totals.orders) : 0,
    },
    previous: {
      revenue: round2(previous.revenue),
      profit:  round2(previous.profit),
      orders:  previous.orders,
    },
    payments: [...payments.values()]
      .map(p => ({ ...p, amount: round2(p.amount) }))
      .sort((a, b) => b.amount - a.amount),
    products: productList.slice(0, 100),
    // Products selling at a thin margin or at a loss (worst first)
    watchlist: productList
      .filter(p => p.revenue > 0 && p.margin < 10)
      .sort((a, b) => a.margin - b.margin)
      .slice(0, 8),
    categories: [...categories.values()].map(finish).sort((a, b) => b.revenue - a.revenue),
    // Products sold with a buying price of 0: their profit is overstated
    missingCost: noCostProducts.size,
  };
}