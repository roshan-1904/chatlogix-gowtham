import { Router } from 'express';
import { prisma } from '../db/prisma.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { istYearMonth, istMonthUtcRange } from '../services/payments/taxReportMath.js';

export const adminDashboardRouter = Router();

adminDashboardRouter.get(
  '/dashboard-summary',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const currentYm = istYearMonth(now);
    const { start, end } = istMonthUtcRange(currentYm);
    const istOffsetMs = 5.5 * 60 * 60 * 1000;
    const istNow = new Date(now.getTime() + istOffsetMs);
    const todayStart = new Date(
      Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - istOffsetMs
    );
    const last7dStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [vendors, products, orderRevenueAggregate] = await Promise.all([
      prisma.vendor.findMany({
        select: { registrationStatus: true }
      }),
      prisma.product.findMany({
        select: { isActive: true, inStock: true, createdAt: true }
      }),
      prisma.order.aggregate({
        _sum: {
          totalAmount: true
        },
        where: {
          status: {
            not: 'cancelled'
          },
          createdAt: {
            gte: start,
            lt: end
          }
        }
      })
    ]);

    const totalVendors = vendors.length;
    const approvedVendors = vendors.filter((v) => v.registrationStatus === 'approved').length;
    const pendingApproval = vendors.filter((v) => v.registrationStatus === 'pending_approval').length;

    const activeProducts = products.filter((p) => p.isActive);
    const totalProducts = products.length;
    const availableProducts = activeProducts.filter((p) => p.inStock).length;
    const newProductsToday = activeProducts.filter((p) => new Date(p.createdAt) >= todayStart).length;
    const newProducts7d = activeProducts.filter((p) => new Date(p.createdAt) >= last7dStart).length;
    const newProductsMonth = activeProducts.filter(
      (p) => new Date(p.createdAt) >= start && new Date(p.createdAt) < end
    ).length;

    return res.json({
      totalVendors,
      approvedVendors,
      pendingApproval,
      orderRevenuePaiseMonth: orderRevenueAggregate._sum.totalAmount ?? 0,
      totalProducts,
      activeProducts: activeProducts.length,
      availableProducts,
      newProductsToday,
      newProducts7d,
      newProductsMonth
    });
  })
);
