import { format } from "date-fns";

export function mapLiveBillRequests(rawList: any[]) {
  return rawList.map((br: any) => {
    const requestedAt = br.requestedAt ? new Date(br.requestedAt) : new Date();
    const minsAgo = Math.max(
      0,
      Math.round((Date.now() - requestedAt.getTime()) / 60000),
    );
    const waiter = br.requestedBy
      ? `${br.requestedBy.firstName || ""} ${br.requestedBy.lastName || ""}`.trim()
      : "Waiter";
    return {
      id: br.id,
      orderId: br.orderId,
      tableNumber: br.table?.number || br.order?.table?.number || "Counter",
      waiterName: waiter || "Waiter",
      total: Number(br.order?.total || 0),
      waitTime: minsAgo < 1 ? "Just now" : `${minsAgo}m ago`,
      guestCount: br.table?.capacity || 2,
      items: (br.order?.items || []).map((it: any) => ({
        name: it.menuItem?.name || "Dish",
        quantity: Number(it.quantity || 1),
        price: Number(it.price || 0),
      })),
    };
  });
}

export function computeLivePaymentBreakdown(livePayments: any[], livePaidOrders: any[]) {
  let telebirrAmt = 0;
  let telebirrCnt = 0;
  let cashAmt = 0;
  let cashCnt = 0;
  let cbeAmt = 0;
  let cbeCnt = 0;
  let otherDigitalAmt = 0;

  const source = livePayments.length > 0 ? livePayments : livePaidOrders;
  source.forEach((entry: any) => {
    const m = String(
      livePayments.length > 0 ? entry.method || "" : entry.paymentMethod || "CASH",
    ).toUpperCase();
    const amt = Number(livePayments.length > 0 ? entry.amount || 0 : entry.total || 0);
    if (m === "CASH") {
      cashAmt += amt;
      cashCnt += 1;
    } else if (m === "TELEBIRR") {
      telebirrAmt += amt;
      telebirrCnt += 1;
    } else if (m.includes("CBE") || m === "BANK_TRANSFER") {
      cbeAmt += amt;
      cbeCnt += 1;
    } else {
      otherDigitalAmt += amt;
    }
  });

  const totalDigital = telebirrAmt + cbeAmt + otherDigitalAmt;
  const totalSales = cashAmt + totalDigital;
  const totalTransactions = source.length;

  return {
    telebirr: {
      amount: telebirrAmt,
      count: telebirrCnt,
      percentage:
        totalSales > 0 ? Number(((telebirrAmt / totalSales) * 100).toFixed(1)) : 0,
    },
    cash: {
      amount: cashAmt,
      count: cashCnt,
      percentage:
        totalSales > 0 ? Number(((cashAmt / totalSales) * 100).toFixed(1)) : 0,
    },
    cbe: {
      amount: cbeAmt + otherDigitalAmt,
      count: cbeCnt,
      percentage:
        totalSales > 0
          ? Number((((cbeAmt + otherDigitalAmt) / totalSales) * 100).toFixed(1))
          : 0,
    },
    totalDigital,
    totalSales,
    totalTransactions,
    avgTicket: totalTransactions > 0 ? totalSales / totalTransactions : 0,
    salesChange: totalSales > 0 ? 100 : 0,
  };
}

export function computeLiveWaiterHandovers(
  livePaidOrders: any[],
  acceptedHandoverIds: Record<string, string>,
) {
  const byWaiter: Record<
    string,
    {
      id: string;
      waiterName: string;
      tables: Set<string>;
      cashOrdersCount: number;
      totalCashCollected: number;
    }
  > = {};

  livePaidOrders
    .filter((o: any) => String(o.paymentMethod || "").toUpperCase() === "CASH")
    .forEach((o: any) => {
      const wId = o.createdBy?.id || o.createdById || "walkin";
      const wName = o.createdBy
        ? `${o.createdBy.firstName || ""} ${o.createdBy.lastName || ""}`.trim()
        : "POS Cashier";
      if (!byWaiter[wId]) {
        byWaiter[wId] = {
          id: `wh-${wId}`,
          waiterName: wName || "Waiter",
          tables: new Set<string>(),
          cashOrdersCount: 0,
          totalCashCollected: 0,
        };
      }
      if (o.table?.number) byWaiter[wId].tables.add(String(o.table.number));
      byWaiter[wId].cashOrdersCount += 1;
      byWaiter[wId].totalCashCollected += Number(o.total || 0);
    });

  return Object.values(byWaiter).map((entry) => ({
    id: entry.id,
    waiterName: entry.waiterName,
    tablesServed:
      entry.tables.size > 0
        ? `Tables ${Array.from(entry.tables).join(", ")}`
        : "Counter / Takeaway",
    cashOrdersCount: entry.cashOrdersCount,
    totalCashCollected: entry.totalCashCollected,
    status: acceptedHandoverIds[entry.id] ? "RECEIVED" : "PENDING",
    receivedAt: acceptedHandoverIds[entry.id],
  }));
}

export function mapLiveRecentTransactions(livePaidOrders: any[]) {
  return livePaidOrders.slice(0, 15).map((o: any) => {
    const dt = o.createdAt ? new Date(o.createdAt) : new Date();
    return {
      id: o.orderNumber || o.id,
      orderNumber: o.orderNumber,
      tableNumber: o.table?.number ? `Table ${o.table.number}` : o.type,
      customerName: o.customerName?.trim() || "Walk-in Guest",
      waiterName: o.createdBy
        ? `${o.createdBy.firstName || ""} ${o.createdBy.lastName || ""}`.trim()
        : "Staff",
      amount: Number(o.total || 0),
      method: o.paymentMethod || "CASH",
      refCode:
        o.payments?.[0]?.transactionRef ||
        o.payments?.[0]?.reference ||
        o.orderNumber,
      time: format(dt, "hh:mm a"),
      date: format(dt, "MMM d, yyyy"),
      items: (o.items || []).map((it: any) => ({
        name: it.menuItem?.name || "Dish",
        qty: Number(it.quantity || 1),
        price: Number(it.price || 0),
      })),
    };
  });
}
