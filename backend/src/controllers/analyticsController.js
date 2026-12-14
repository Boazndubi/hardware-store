// Analytics Controller
// GET /api/reports/analytics?period=day|week|month|year
// Revenue, profit, payment mix, top products and categories for the Reports page.

import { PrismaClient } from '@prisma/client';
import { buildAnalytics, windowFor, PERIOD_BUCKETS } from '../lib/analytics.js';

const prisma = new PrismaClient();

export const getAnalytics = async (req, res) => {
  try {
    const period = PERIOD_BUCKETS[req.query.period] ? req.query.period : 'day';
    const now = Date.now();
    const { prevStart, end } = windowFor(now, period);

    // One query covers the current window and the one before it (for comparison)
    const sales = await prisma.sale.findMany({
      where: {
        branch:    { businessId: req.user.businessId },
        status:    'COMPLETED',
        createdAt: { gte: new Date(prevStart), lt: new Date(end) },
      },
      select: {
        createdAt: true,
        subtotal:  true,
        vatAmount: true,
        total:     true,
        payments:  { select: { method: true, amount: true } },
        saleItems: {
          select: {
            quantity: true,
            total:    true,
            product: {
              select: {
                id: true, name: true, unit: true, buyingPrice: true,
                category: { select: { name: true } },
              },
            },
          },
        },
      },
    });

    res.json(buildAnalytics(sales, { period, now }));
  } catch (error) {
    console.error('Analytics error:', error);
    res.status(500).json({ error: 'Failed to load analytics', message: error.message });
  }
};