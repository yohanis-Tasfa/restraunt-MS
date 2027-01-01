import { Banknote, CreditCard, Receipt, Smartphone } from "lucide-react";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

interface CashierRecentReceiptsTableProps {
  transactions: any[];
  onViewAllOrders: () => void;
  onSelectReceipt: (tx: any) => void;
}

function renderPaymentBadge(method: string, refCode?: string) {
  switch (method.toUpperCase()) {
    case "TELEBIRR":
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200">
            <Smartphone className="w-3 h-3 text-[#00A3E0]" />
            Telebirr
          </span>
          {refCode && (
            <span className="text-[10px] text-gray-400 font-mono">{refCode}</span>
          )}
        </div>
      );
    case "CBE_BIRR":
    case "CBE BIRR":
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
            <Smartphone className="w-3 h-3 text-purple-600" />
            CBE Birr
          </span>
          {refCode && (
            <span className="text-[10px] text-gray-400 font-mono">{refCode}</span>
          )}
        </div>
      );
    case "CASH":
      return (
        <div className="flex flex-col items-start gap-0.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Banknote className="w-3 h-3 text-emerald-600" />
            Cash Handover
          </span>
          <span className="text-[10px] text-emerald-600 font-medium">In Till</span>
        </div>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-gray-100 text-gray-800 border border-gray-200">
          <CreditCard className="w-3 h-3 text-gray-600" />
          {method}
        </span>
      );
  }
}

export function CashierRecentReceiptsTable({
  transactions,
  onViewAllOrders,
  onSelectReceipt,
}: CashierRecentReceiptsTableProps) {
  return (
    <Card className="border-gray-200 shadow-xs overflow-hidden">
      <CardHeader className="bg-gray-50/70 border-b border-gray-100 py-3.5 px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Receipt className="w-4.5 h-4.5 text-amber-600" />
              Completed Receipts &amp; Settled Tickets
            </CardTitle>
            <p className="text-xs text-gray-500 mt-0.5">
              Official printed receipts and settled floor tickets
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onViewAllOrders}
            className="text-xs text-blue-600 hover:text-blue-700 h-8 self-start sm:self-auto"
          >
            All Orders Page &rarr;
          </Button>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Receipt #
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Table / Customer
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Payment Method
                </th>
                <th className="px-5 py-3.5 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Time
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Amount Paid
                </th>
                <th className="px-5 py-3.5 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-gray-500">
                    No completed receipts recorded today yet.
                  </td>
                </tr>
              ) : (
                transactions.map((tx: any) => (
                  <tr key={tx.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="font-mono text-xs font-bold text-gray-900">
                        {tx.id}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-gray-900">
                          {tx.tableNumber}
                        </span>
                        <span className="text-xs text-gray-500">
                          {tx.customerName} • Waiter: {tx.waiterName}
                        </span>
                      </div>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap">
                      {renderPaymentBadge(tx.method, tx.refCode)}
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-sm text-gray-600">
                      <div className="font-medium text-gray-900">{tx.time}</div>
                      <div className="text-[11px] text-gray-400">{tx.date}</div>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <span className="text-sm font-extrabold text-gray-900">
                        Br{" "}
                        {tx.amount.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 whitespace-nowrap text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSelectReceipt(tx)}
                        className="h-8 px-2.5 text-xs font-semibold border-gray-300 hover:bg-gray-100 gap-1 text-gray-700"
                      >
                        <Receipt className="w-3.5 h-3.5 text-gray-500" />
                        Receipt
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
