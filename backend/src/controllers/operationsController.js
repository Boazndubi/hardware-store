// Operations Controller
// GET /api/reports/operations
// Day-to-day panels for the dashboard: recent transactions, stock alerts,
// supplier balances and staff activity.

import { PrismaClient } from '@prisma/client';
import { buildOperations, SALES_WINDOW_DAYS } from '../lib/operations.js';

const prisma = new PrismaClient();

export const getOperations = async (req, res) => {
  try {
    const { businessId } = req.user;
    const since = new Date(Date.now() - SALES_WINDOW_DAYS * 24 * 60 * 60 * 1000);
    const completed = { branch: { businessId }, status: 'COMPLETED' };

    const [
      inventory, soldItems, suppliers, supplierTotals,
      recentSales, movements, supplierPayments, customerPayments,
    ] = await Promise.all([
      prisma.inventory.findMany({
        where: { branch: { businessId }, product: { isActive: true } },
        select: {
          id: true, quantity: true, reorderLevel: true,
          product: { select: { id: true, name: true, unit: true } },
          branch:  { select: { id: true, name: true } },
        },
      }),
      prisma.saleItem.findMany({
        where:  { sale: { ...completed, createdAt: { gte: since } } },
        select: { productId: true, quantity: true, sale: { select: { branchId: true } } },
      }),
      prisma.supplier.findMany({
        where:   { businessId, balanceOwed: { gt: 0 } },
        orderBy: { balanceOwed: 'desc' },
        take:    6,
        select: {
          id: true, name: true, phone: true, balanceOwed: true,
          supplierPayments: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
        },
      }),
      prisma.supplier.aggregate({
        where:  { businessId, balanceOwed: { gt: 0 } },
        _sum:   { balanceOwed: true },
        _count: { _all: true },
      }),
      prisma.sale.findMany({
        where:   completed,
        orderBy: { createdAt: 'desc' },
        take:    20,
        select: {
          id: true, total: true, createdAt: true,
          cashier:   { select: { name: true } },
          customer:  { select: { name: true } },
          payments:  { select: { method: true } },
          saleItems: { take: 3, select: { quantity: true, product: { select: { name: true, unit: true } } } },
          _count:    { select: { saleItems: true } },
        },
      }),
      // Everything except sales: sales already show under Recent transactions
      prisma.stockMovement.findMany({
        where:   { type: { not: 'SALE' }, inventory: { branch: { businessId } } },
        orderBy: { createdAt: 'desc' },
        take:    15,
        select: {
          id: true, quantity: true, type: true, reason: true, createdAt: true,
          user:      { select: { name: true } },
          inventory: { select: { product: { select: { name: true, unit: true } }, branch: { select: { name: true } } } },
        },
      }),
      prisma.supplierPayment.findMany({
        where:   { supplier: { businessId } },
        orderBy: { createdAt: 'desc' },
        take:    10,
        select: {
          id: true, amount: true, method: true, createdAt: true,
          paidBy:   { select: { name: true } },
          supplier: { select: { name: true } },
        },
      }),
      // Money received on a customer's account (not tied to one sale)
      prisma.payment.findMany({
        where:   { saleId: null, customer: { businessId } },
        orderBy: { createdAt: 'desc' },
        take:    10,
        select: {
          id: true, amount: true, method: true, createdAt: true,
          receivedBy: { select: { name: true } },
          customer:   { select: { name: true } },
        },
      }),
    ]);

    res.json(buildOperations({
      inventory, soldItems, suppliers,
      supplierTotals: { count: supplierTotals._count._all, total: supplierTotals._sum.balanceOwed },
      recentSales, movements, supplierPayments, customerPayments,
    }));
  } catch (error) {
    console.error('Operations error:', error);
    res.status(500).json({ error: 'Failed to load dashboard details', message: error.message });
  }
};
