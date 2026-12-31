import { Request, Response } from 'express';
import { ReportService } from '../services/report.service';
import { ApiResponse } from '../utils/ApiResponse';
import { asyncHandler } from '../utils/asyncHandler';

const reportService = new ReportService();

// ============ SALES REPORTS ============

export const getSalesSummary = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getSalesSummary(params);
  res.json(new ApiResponse(200, report, 'Sales summary retrieved successfully'));
});

export const getSalesByDate = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate, groupBy } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const validGroupBy = ['day', 'week', 'month'];
  const group = groupBy && validGroupBy.includes(groupBy as string) 
    ? (groupBy as 'day' | 'week' | 'month') 
    : 'day';

  const report = await reportService.getSalesByDate(params, group);
  res.json(new ApiResponse(200, report, 'Sales by date retrieved successfully'));
});

export const getTopSellingItems = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate, limit } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const limitNum = limit ? parseInt(limit as string) : 10;
  const report = await reportService.getTopSellingItems(params, limitNum);
  res.json(new ApiResponse(200, report, 'Top selling items retrieved successfully'));
});

// ============ INVENTORY REPORTS ============

export const getInventorySummary = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
  };

  const report = await reportService.getInventorySummary(params);
  res.json(new ApiResponse(200, report, 'Inventory summary retrieved successfully'));
});

export const getInventoryMovements = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getInventoryMovements(params);
  res.json(new ApiResponse(200, report, 'Inventory movements retrieved successfully'));
});

export const getLowStockReport = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
  };

  const report = await reportService.getLowStockReport(params);
  res.json(new ApiResponse(200, report, 'Low stock report retrieved successfully'));
});

export const getExpiringItemsReport = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, days } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
  };

  const daysAhead = days ? parseInt(days as string) : 7;
  const report = await reportService.getExpiringItemsReport(params, daysAhead);
  res.json(new ApiResponse(200, report, 'Expiring items report retrieved successfully'));
});

// ============ CUSTOMER REPORTS ============

export const getCustomerSummary = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getCustomerSummary(params);
  res.json(new ApiResponse(200, report, 'Customer summary retrieved successfully'));
});

export const getTopCustomers = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate, limit } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const limitNum = limit ? parseInt(limit as string) : 10;
  const report = await reportService.getTopCustomers(params, limitNum);
  res.json(new ApiResponse(200, report, 'Top customers retrieved successfully'));
});

// ============ REVENUE REPORTS ============

export const getRevenueByBranch = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getRevenueByBranch(params);
  res.json(new ApiResponse(200, report, 'Revenue by branch retrieved successfully'));
});

export const getRevenueByCategory = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getRevenueByCategory(params);
  res.json(new ApiResponse(200, report, 'Revenue by category retrieved successfully'));
});

// ============ DASHBOARD ============

export const getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
  const { restaurantId, branchId, startDate, endDate } = req.query;

  const params = {
    restaurantId: restaurantId as string,
    branchId: branchId as string,
    startDate: startDate as string,
    endDate: endDate as string,
  };

  const report = await reportService.getDashboardStats(params);
  res.json(new ApiResponse(200, report, 'Dashboard statistics retrieved successfully'));
});

// ============ EXPENSE REPORTS ============

export const getExpensesSummary = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;
  
  // Use expenses API directly via prisma
  const prisma = require('../config/database').default;
  
  const where: any = {};
  if (startDate && endDate) {
    where.date = {
      gte: new Date(startDate as string),
      lte: new Date(endDate as string),
    };
  }

  const expenses = await prisma.expense.findMany({ where });
  const activeExpenses = expenses.filter((exp: any) => exp.status !== 'REJECTED');

  const summary = {
    totalExpenses: activeExpenses.reduce((sum: number, exp: any) => sum + exp.amount, 0),
    totalPaid: expenses.filter((exp: any) => exp.status === 'APPROVED').reduce((sum: number, exp: any) => sum + exp.amount, 0),
    totalPending: expenses.filter((exp: any) => exp.status === 'PENDING').reduce((sum: number, exp: any) => sum + exp.amount, 0),
    totalRejected: expenses.filter((exp: any) => exp.status === 'REJECTED').reduce((sum: number, exp: any) => sum + exp.amount, 0),
    expenseCount: activeExpenses.length,
  };

  const byCategory = activeExpenses.reduce((acc: any, exp: any) => {
    if (!acc[exp.category]) {
      acc[exp.category] = { category: exp.category, amount: 0, count: 0 };
    }
    acc[exp.category].amount += exp.amount;
    acc[exp.category].count += 1;
    return acc;
  }, {});

  const result = {
    period: {
      startDate: startDate || new Date(0).toISOString(),
      endDate: endDate || new Date().toISOString(),
    },
    summary,
    byCategory: Object.values(byCategory),
  };

  res.json(new ApiResponse(200, result, 'Expense summary retrieved successfully'));
});

// ============ PROFIT & LOSS ============

export const getProfitLoss = asyncHandler(async (req: Request, res: Response) => {
  const { startDate, endDate } = req.query;
  const prisma = require('../config/database').default;

  const where: any = {};
  if (startDate && endDate) {
    where.createdAt = {
      gte: new Date(startDate as string),
      lte: new Date(endDate as string),
    };
  }

  // Realized revenue only: paid orders excluding cancelled, refunded, and unverified online orders
  const orders = await prisma.order.findMany({
    where: {
      ...where,
      status: { notIn: ['CANCELLED', 'REFUNDED', 'AWAITING_VERIFICATION'] },
      paymentStatus: 'PAID',
    },
    select: {
      subtotal: true,
      discount: true,
      tax: true,
      vat: true,
      serviceCharge: true,
      total: true,
    },
  });

  const grossSales = orders.reduce((sum: number, order: any) => sum + (order.subtotal || 0), 0);
  const discounts = orders.reduce((sum: number, order: any) => sum + (order.discount || 0), 0);
  const tax = orders.reduce((sum: number, order: any) => sum + (order.tax || 0), 0);
  const vat = orders.reduce((sum: number, order: any) => sum + (order.vat || 0), 0);
  const serviceCharge = orders.reduce((sum: number, order: any) => sum + (order.serviceCharge || 0), 0);
  const totalRevenue = orders.reduce((sum: number, order: any) => sum + (order.total || 0), 0);
  const netSales = Math.max(0, grossSales - discounts);

  const revenue = {
    sales: netSales,
    grossSales,
    discounts,
    tax,
    vat,
    serviceCharge,
    totalRevenue,
  };

  // Only APPROVED expenses count toward actual Profit & Loss (exclude PENDING and REJECTED)
  const expenseWhere: any = { status: 'APPROVED' };
  if (startDate && endDate) {
    expenseWhere.date = {
      gte: new Date(startDate as string),
      lte: new Date(endDate as string),
    };
  }

  const approvedExpenses = await prisma.expense.findMany({
    where: expenseWhere,
    select: { category: true, amount: true },
  });

  const dynamicTotals: Record<string, number> = {};
  const expenses = {
    ingredients: 0,
    utilities: 0,
    payroll: 0,
    rent: 0,
    marketing: 0,
    maintenance: 0,
    other: 0,
    totalExpenses: 0,
  };

  for (const exp of approvedExpenses) {
    const amount = Number(exp.amount || 0);
    const label = String(exp.category || 'Other').trim() || 'Other';
    const key = label.toLowerCase();
    dynamicTotals[label] = (dynamicTotals[label] || 0) + amount;
    expenses.totalExpenses += amount;

    if (key === 'ingredients') expenses.ingredients += amount;
    else if (key === 'utilities') expenses.utilities += amount;
    else if (key === 'payroll') expenses.payroll += amount;
    else if (key === 'rent') expenses.rent += amount;
    else if (key === 'marketing') expenses.marketing += amount;
    else if (key === 'maintenance') expenses.maintenance += amount;
    else expenses.other += amount;
  }

  // Profit is based on net sales (excluding pass-through tax, VAT, and service charge)
  const gross = netSales - expenses.ingredients;
  const net = netSales - expenses.totalExpenses;

  const profit = {
    gross,
    net,
    margin: netSales > 0 ? (net / netSales) * 100 : 0,
  };

  const result = {
    period: {
      startDate: startDate || new Date(0).toISOString(),
      endDate: endDate || new Date().toISOString(),
    },
    revenue,
    expenses,
    expensesByCategory: Object.entries(dynamicTotals).map(([category, amount]) => ({
      category,
      amount,
    })),
    profit,
  };

  res.json(new ApiResponse(200, result, 'Profit & Loss report retrieved successfully'));
});
