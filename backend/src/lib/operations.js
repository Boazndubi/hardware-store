// Dashboard operations: pure functions, no database access.
// The controller fetches the rows and hands them to buildOperations().

export const SALES_WINDOW_DAYS = 14; // how far back we look to see how fast things sell

const num    = (v) => parseFloat(v ?? 0) || 0;
const round1 = (n) => Math.round(n * 10) / 10;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function buildOperations(raw) {
  const {
    inventory = [], soldItems = [], suppliers = [], supplierTotals = {},
    recentSales = [], movements = [], supplierPayments = [], customerPayments = [],
  } = raw;

  // ── Stock alerts ──
  // Units sold per day for each product in each branch
  const soldPerBranch = new Map();
  for (const s of soldItems) {
    const key = `${s.productId}:${s.sale?.branchId}`;
    soldPerBranch.set(key, (soldPerBranch.get(key) || 0) + num(s.quantity));
  }

  const alerts = inventory
    .filter(i => num(i.quantity) <= num(i.reorderLevel))
    .map(i => {
      const quantity = num(i.quantity);
      const perDay = (soldPerBranch.get(`${i.product.id}:${i.branch.id}`) || 0) / SALES_WINDOW_DAYS;
      return {
        id:           i.id,
        name:         i.product.name,
        unit:         i.product.unit,
        branch:       i.branch.name,
        quantity,
        reorderLevel: num(i.reorderLevel),
        status:       quantity <= 0 ? 'OUT' : 'LOW',
        soldPerDay:   round1(perDay),
        daysLeft:     quantity <= 0 ? 0 : perDay > 0 ? round1(quantity / perDay) : null,
      };
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'OUT' ? -1 : 1;
      // Fastest to run out first; items with no recent sales go last
      const da = a.daysLeft ?? Infinity;
      const db = b.daysLeft ?? Infinity;
      if (da !== db) return da - db;
      const ra = a.reorderLevel > 0 ? a.quantity / a.reorderLevel : 0;
      const rb = b.reorderLevel > 0 ? b.quantity / b.reorderLevel : 0;
      return ra - rb;
    });

  // ── Recent transactions ──
  const recentTransactions = recentSales.map(s => {
    const methods = [...new Set((s.payments || []).map(p => p.method))];
    return {
      id:        s.id,
      createdAt: s.createdAt,
      total:     num(s.total),
      cashier:   s.cashier?.name || '',
      customer:  s.customer?.name || null,
      method:    methods.length === 1 ? methods[0] : 'SPLIT',
      itemCount: s._count?.saleItems ?? (s.saleItems || []).length,
      items:     (s.saleItems || []).map(i => ({
        name: i.product?.name || 'Item', unit: i.product?.unit || '', quantity: num(i.quantity),
      })),
    };
  });

  // ── Supplier balances ──
  const supplierBalances = {
    count: supplierTotals.count || 0,
    total: round2(num(supplierTotals.total)),
    suppliers: suppliers.map(s => ({
      id:            s.id,
      name:          s.name,
      phone:         s.phone || null,
      balanceOwed:   num(s.balanceOwed),
      lastPaymentAt: s.supplierPayments?.[0]?.createdAt || null,
    })),
  };

  // ── Staff activity (newest first) ──
  const activity = [
    ...movements.map(m => ({
      id: `m-${m.id}`, at: m.createdAt, type: m.type, who: m.user?.name || 'Someone',
      product: m.inventory?.product?.name || '', unit: m.inventory?.product?.unit || '',
      quantity: num(m.quantity), reason: m.reason || null, branch: m.inventory?.branch?.name || '',
    })),
    ...supplierPayments.map(p => ({
      id: `sp-${p.id}`, at: p.createdAt, type: 'SUPPLIER_PAYMENT', who: p.paidBy?.name || 'Someone',
      supplier: p.supplier?.name || '', amount: num(p.amount), method: p.method,
    })),
    ...customerPayments.map(p => ({
      id: `cp-${p.id}`, at: p.createdAt, type: 'CUSTOMER_PAYMENT', who: p.receivedBy?.name || 'Someone',
      customer: p.customer?.name || '', amount: num(p.amount), method: p.method,
    })),
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 15);

  return {
    generatedAt: new Date().toISOString(),
    stockAlerts: {
      outCount: alerts.filter(a => a.status === 'OUT').length,
      lowCount: alerts.filter(a => a.status === 'LOW').length,
      items:    alerts.slice(0, 25),
    },
    recentTransactions,
    supplierBalances,
    activity,
  };
}