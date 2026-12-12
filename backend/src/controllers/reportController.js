// Report Controller
// These endpoints power the owner dashboard and reports section.
// All figures are calculated from real transaction data.

import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// ── DASHBOARD SUMMARY ─────────────────────────
// GET /api/reports/dashboard
// The first thing the owner sees when they log in.
// Priority order agreed in requirements:
// 1. Today's total sales
// 2. Low stock alerts
// 3. Unpaid customer balances
// 4. Supplier payments due
// 5. Profit summary
export const getDashboard = async (req, res) => {
  try {
    const businessId = req.user.businessId;

    // Date range for today
    const today     = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay   = new Date(today.setHours(23, 59, 59, 999));

    // Run all queries in parallel for speed
    const [
      todaySales,
      lowStockItems,
      outstandingCustomers,
      suppliersOwed,
      allTimeSales,
    ] = await Promise.all([

      // 1. Today's sales
      prisma.sale.findMany({
        where: {
          branch:    { businessId },
          status:    'COMPLETED',
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
        include: { payments: true },
      }),

      // 2. Low stock — products at or below reorder level
      prisma.inventory.findMany({
        where: {
          branch:  { businessId },
          product: { isActive: true },
        },
        include: {
          product: { select: { name: true, sku: true, unit: true } },
          branch:  { select: { name: true } },
        },
      }),

      // 3. Customers with outstanding credit balances
      prisma.customer.findMany({
        where: {
          businessId,
          creditBalance: { gt: 0 },
        },
        orderBy: { creditBalance: 'desc' },
        take: 5, // top 5 debtors
        select: {
          id:            true,
          name:          true,
          phone:         true,
          creditBalance: true,
          creditLimit:   true,
        },
      }),

      // 4. Suppliers we owe money to
      prisma.supplier.findMany({
        where: {
          businessId,
          balanceOwed: { gt: 0 },
        },
        orderBy: { balanceOwed: 'desc' },
        take: 5,
        select: {
          id:          true,
          name:        true,
          balanceOwed: true,
        },
      }),

      // 5. All time sales for profit calculation
      prisma.sale.findMany({
        where: {
          branch: { businessId },
          status: 'COMPLETED',
        },
        include: {
          saleItems: {
            include: {
              product: { select: { buyingPrice: true } }
            }
          },
        },
      }),
    ]);

    // Calculate today's totals
    const todayRevenue  = todaySales.reduce((sum, s) => sum + parseFloat(s.total), 0);
    const todayVAT      = todaySales.reduce((sum, s) => sum + parseFloat(s.vatAmount), 0);
    const todayPayments = {
      CASH:          0,
      MPESA:         0,
      BANK_TRANSFER: 0,
      CHEQUE:        0,
      CREDIT:        0,
    };
    todaySales.forEach(sale => {
      sale.payments.forEach(p => {
        todayPayments[p.method] += parseFloat(p.amount);
      });
    });

    // Filter genuinely low stock items
    const lowStock = lowStockItems.filter(inv =>
      parseFloat(inv.quantity) <= parseFloat(inv.reorderLevel)
    );

    // Calculate all-time profit
    // Profit = selling price - buying price per item sold
    let totalRevenue = 0;
    let totalCOGS    = 0; // Cost of Goods Sold
    allTimeSales.forEach(sale => {
      totalRevenue += parseFloat(sale.total);
      sale.saleItems.forEach(item => {
        totalCOGS += parseFloat(item.product.buyingPrice) * parseFloat(item.quantity);
      });
    });
    const grossProfit = totalRevenue - totalCOGS;

    res.json({
      today: {
        salesCount: todaySales.length,
        revenue:    todayRevenue,
        vat:        todayVAT,
        payments:   todayPayments,
      },
      lowStock: {
        count: lowStock.length,
        items: lowStock,
      },
      outstandingCustomers: {
        count: outstandingCustomers.length,
        total: outstandingCustomers.reduce((sum, c) => sum + parseFloat(c.creditBalance), 0),
        customers: outstandingCustomers,
      },
      suppliersOwed: {
        count: suppliersOwed.length,
        total: suppliersOwed.reduce((sum, s) => sum + parseFloat(s.balanceOwed), 0),
        suppliers: suppliersOwed,
      },
      profitSummary: {
        totalRevenue,
        totalCOGS,
        grossProfit,
        margin: totalRevenue > 0
          ? ((grossProfit / totalRevenue) * 100).toFixed(2)
          : 0,
      },
    });

  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to load dashboard', message: error.message });
  }
};

// ── SALES REPORT ──────────────────────────────
// GET /api/reports/sales
// Filterable by date range and branch
export const getSalesReport = async (req, res) => {
  try {
    const { from, to, branchId } = req.query;

    const where = {
      branch: { businessId: req.user.businessId },
      status: 'COMPLETED',
      ...((from || to) && {
        createdAt: {
          ...(from && { gte: new Date(from) }),
          ...(to   && { lte: new Date(to)   }),
        }
      }),
      ...(branchId && { branchId }),
    };

    const sales = await prisma.sale.findMany({
      where,
      include: {
        saleItems: {
          include: {
            product: {
              select: { name: true, sku: true, buyingPrice: true }
            }
          }
        },
        payments: true,
        cashier:  { select: { name: true } },
        branch:   { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Calculate report totals
    let totalRevenue  = 0;
    let totalCOGS     = 0;
    let totalVAT      = 0;
    let totalDiscount = 0;

    sales.forEach(sale => {
      totalRevenue  += parseFloat(sale.total);
      totalVAT      += parseFloat(sale.vatAmount);
      totalDiscount += parseFloat(sale.discount);
      sale.saleItems.forEach(item => {
        totalCOGS += parseFloat(item.product.buyingPrice) * parseFloat(item.quantity);
      });
    });

    res.json({
      summary: {
        totalSales:    sales.length,
        totalRevenue,
        totalCOGS,
        grossProfit:   totalRevenue - totalCOGS,
        totalVAT,
        totalDiscount,
      },
      sales,
    });

  } catch (error) {
    res.status(500).json({ error: 'Failed to generate sales report', message: error.message });
  }
};

// ── STOCK VALUATION REPORT ────────────────────
// GET /api/reports/stock
// What is our current stock worth at buying price
export const getStockReport = async (req, res) => {
  try {
    const { branchId } = req.query;

    const inventory = await prisma.inventory.findMany({
      where: {
        branch:  { businessId: req.user.businessId },
        product: { isActive: true },
        ...(branchId && { branchId }),
      },
      include: {
        product: {
          include: {
            category: { select: { name: true } }
          }
        },
        branch: { select: { name: true } },
      },
      orderBy: { product: { name: 'asc' } },
    });

    // Calculate stock value
    const items = inventory.map(inv => ({
      product:      inv.product.name,
      sku:          inv.product.sku,
      category:     inv.product.category?.name || 'Uncategorized',
      branch:       inv.branch.name,
      unit:         inv.product.unit,
      quantity:     parseFloat(inv.quantity),
      reorderLevel: parseFloat(inv.reorderLevel),
      buyingPrice:  parseFloat(inv.product.buyingPrice),
      sellingPrice: parseFloat(inv.product.sellingPrice),
      // Total value at buying price
      stockValue:   parseFloat(inv.quantity) * parseFloat(inv.product.buyingPrice),
      // Is this item low on stock?
      isLowStock:   parseFloat(inv.quantity) <= parseFloat(inv.reorderLevel),
    }));

    const totalStockValue = items.reduce((sum, i) => sum + i.stockValue, 0);
    const lowStockCount   = items.filter(i => i.isLowStock).length;

    res.json({
      summary: {
        totalProducts:  items.length,
        totalStockValue,
        lowStockCount,
      },
      items,
    });

  } catch (error) {
    res.status(500).json({ error: 'Failed to generate stock report', message: error.message });
  }
};

// ── BEST SELLING PRODUCTS ─────────────────────
// GET /api/reports/best-sellers
export const getBestSellers = async (req, res) => {
  try {
    const { from, to, limit } = req.query;

    // Aggregate sales by product
    const bestSellers = await prisma.saleItem.groupBy({
      by: ['productId'],
      where: {
        sale: {
          branch: { businessId: req.user.businessId },
          status: 'COMPLETED',
          ...((from || to) && {
            createdAt: {
              ...(from && { gte: new Date(from) }),
              ...(to   && { lte: new Date(to)   }),
            }
          }),
        },
      },
      _sum: {
        quantity: true,
        total:    true,
      },
      orderBy: {
        _sum: { total: 'desc' },
      },
      take: parseInt(limit || 10),
    });

    // Fetch product details for each result
    const results = await Promise.all(
      bestSellers.map(async (item) => {
        const product = await prisma.product.findUnique({
          where: { id: item.productId },
          select: {
            name:     true,
            sku:      true,
            unit:     true,
            category: { select: { name: true } },
          },
        });
        return {
          product,
          totalQuantitySold: parseFloat(item._sum.quantity),
          totalRevenue:      parseFloat(item._sum.total),
        };
      })
    );

    res.json(results);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch best sellers', message: error.message });
  }
};

// ── OVERVIEW (powers the dashboard) ───────────
// GET /api/reports/overview?days=7
// Everything the dashboard needs in one request.
// "Today" follows Kenya time (UTC+3), not the server's clock,
// so sales made after midnight in Nairobi count towards the new day.
const DAY_MS = 24 * 60 * 60 * 1000;
const KENYA_OFFSET_MS = 3 * 60 * 60 * 1000;
const startOfKenyaDay = (ts) =>
  Math.floor((ts + KENYA_OFFSET_MS) / DAY_MS) * DAY_MS - KENYA_OFFSET_MS;
const kenyaDateKey = (date) =>
  new Date(date.getTime() + KENYA_OFFSET_MS).toISOString().slice(0, 10);
const num    = (v) => parseFloat(v ?? 0) || 0;
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export const getOverview = async (req, res) => {
  try {
    const { businessId } = req.user;
    const days       = Math.min(90, Math.max(7, parseInt(req.query.days, 10) || 7));
    const todayStart = startOfKenyaDay(Date.now());
    const rangeStart = new Date(todayStart - (days - 1) * DAY_MS);
    const weekStart  = new Date(todayStart - 6 * DAY_MS);
    const completed  = { branch: { businessId }, status: 'COMPLETED' };

    const [
      sales, payments, bestRaw, inventory,
      owingTotals, owingTop, supplierTotals, recent,
    ] = await Promise.all([
      prisma.sale.findMany({
        where:  { ...completed, createdAt: { gte: rangeStart } },
        select: {
          total: true, vatAmount: true, createdAt: true,
          cashier: { select: { name: true } },
        },
      }),
      prisma.payment.groupBy({
        by: ['method'],
        where: { sale: { ...completed, createdAt: { gte: new Date(todayStart) } } },
        _sum: { amount: true },
      }),
      prisma.saleItem.groupBy({
        by: ['productId'],
        where: { sale: { ...completed, createdAt: { gte: weekStart } } },
        _sum: { quantity: true, total: true },
        orderBy: { _sum: { total: 'desc' } },
        take: 5,
      }),
      prisma.inventory.findMany({
        where: { branch: { businessId }, product: { isActive: true } },
        include: {
          product: { select: { name: true, unit: true } },
          branch:  { select: { name: true } },
        },
      }),
      prisma.customer.aggregate({
        where: { businessId, creditBalance: { gt: 0 } },
        _sum: { creditBalance: true },
        _count: { _all: true },
      }),
      prisma.customer.findMany({
        where: { businessId, creditBalance: { gt: 0 } },
        orderBy: { creditBalance: 'desc' },
        take: 5,
        select: { id: true, name: true, phone: true, creditBalance: true, creditLimit: true },
      }),
      prisma.supplier.aggregate({
        where: { businessId, balanceOwed: { gt: 0 } },
        _sum: { balanceOwed: true },
        _count: { _all: true },
      }),
      prisma.sale.findMany({
        where: completed,
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true, total: true, createdAt: true,
          cashier:  { select: { name: true } },
          customer: { select: { name: true } },
          payments: { select: { method: true } },
          _count:   { select: { saleItems: true } },
        },
      }),
    ]);

    // Names for the best sellers
    const products = await prisma.product.findMany({
      where:  { id: { in: bestRaw.map(b => b.productId) }, businessId },
      select: { id: true, name: true, unit: true },
    });
    const bestSellers = bestRaw
      .map(b => {
        const p = products.find(x => x.id === b.productId);
        return p && {
          name: p.name, unit: p.unit,
          quantity: num(b._sum.quantity), revenue: round2(num(b._sum.total)),
        };
      })
      .filter(Boolean);

    // Sales per day, today vs yesterday, and per cashier
    const buckets  = new Map();
    const cashiers = new Map();
    let today = { revenue: 0, vat: 0, salesCount: 0 };
    let yesterday = { revenue: 0, salesCount: 0 };

    for (const s of sales) {
      const amount = num(s.total);
      const key    = kenyaDateKey(s.createdAt);
      const bucket = buckets.get(key) || { revenue: 0, salesCount: 0 };
      bucket.revenue += amount;
      bucket.salesCount += 1;
      buckets.set(key, bucket);

      const t = s.createdAt.getTime();
      if (t >= todayStart) {
        today.revenue += amount;
        today.vat += num(s.vatAmount);
        today.salesCount += 1;
        const name = s.cashier?.name || 'Unknown';
        const c = cashiers.get(name) || { name, salesCount: 0, revenue: 0 };
        c.salesCount += 1;
        c.revenue += amount;
        cashiers.set(name, c);
      } else if (t >= todayStart - DAY_MS) {
        yesterday.revenue += amount;
        yesterday.salesCount += 1;
      }
    }

    const trend = Array.from({ length: days }, (_, i) => {
      const key = kenyaDateKey(new Date(todayStart - (days - 1 - i) * DAY_MS));
      const b   = buckets.get(key) || { revenue: 0, salesCount: 0 };
      return { date: key, revenue: round2(b.revenue), salesCount: b.salesCount };
    });

    const methodTotals = { CASH: 0, MPESA: 0, BANK_TRANSFER: 0, CHEQUE: 0, CREDIT: 0 };
    payments.forEach(p => { methodTotals[p.method] = round2(num(p._sum.amount)); });

    const lowAll = inventory
      .filter(i => num(i.quantity) <= num(i.reorderLevel))
      .sort((a, b) => num(a.quantity) - num(b.quantity));

    res.json({
      generatedAt: new Date().toISOString(),
      today: {
        revenue:          round2(today.revenue),
        vat:              round2(today.vat),
        salesCount:       today.salesCount,
        yesterdayRevenue: round2(yesterday.revenue),
        yesterdaySales:   yesterday.salesCount,
        payments:         methodTotals,
      },
      trend,
      bestSellers,
      cashiers: [...cashiers.values()]
        .map(c => ({ ...c, revenue: round2(c.revenue) }))
        .sort((a, b) => b.revenue - a.revenue),
      lowStock: {
        count: lowAll.length,
        items: lowAll.slice(0, 6).map(i => ({
          id:           i.id,
          name:         i.product.name,
          unit:         i.product.unit,
          branch:       i.branch.name,
          quantity:     num(i.quantity),
          reorderLevel: num(i.reorderLevel),
        })),
      },
      owing: {
        count: owingTotals._count._all,
        total: round2(num(owingTotals._sum.creditBalance)),
        customers: owingTop.map(c => ({
          id: c.id, name: c.name, phone: c.phone,
          creditBalance: num(c.creditBalance), creditLimit: num(c.creditLimit),
        })),
      },
      suppliersOwed: {
        count: supplierTotals._count._all,
        total: round2(num(supplierTotals._sum.balanceOwed)),
      },
      recentSales: recent.map(s => {
        const methods = [...new Set(s.payments.map(p => p.method))];
        return {
          id:        s.id,
          createdAt: s.createdAt,
          total:     num(s.total),
          cashier:   s.cashier?.name || '',
          customer:  s.customer?.name || null,
          items:     s._count.saleItems,
          method:    methods.length === 1 ? methods[0] : 'SPLIT',
        };
      }),
    });
  } catch (error) {
    console.error('Overview error:', error);
    res.status(500).json({ error: 'Failed to load dashboard', message: error.message });
  }
};
