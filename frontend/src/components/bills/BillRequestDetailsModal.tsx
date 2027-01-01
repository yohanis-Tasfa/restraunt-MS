import { format } from 'date-fns';
import { CheckCircle, Loader2, Receipt, XCircle } from 'lucide-react';
import { BillRequestStatus, type BillRequest } from '../../api/billRequests';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';

interface BillRequestDetailsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: BillRequest | null;
  getStatusColor: (status: BillRequestStatus) => string;
  getPriorityColor: (priority: number) => string;
  onProcess: (id: string) => void;
  onProcessAndGenerate: (request: BillRequest) => void;
  onGenerateBill: (request: BillRequest) => void;
  onComplete: (id: string) => void;
  onCancel: (id: string) => void;
}

export function BillRequestDetailsModal({
  open,
  onOpenChange,
  request,
  getStatusColor,
  getPriorityColor,
  onProcess,
  onProcessAndGenerate,
  onGenerateBill,
  onComplete,
  onCancel,
}: BillRequestDetailsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#0d111a] border dark:border-[#283044]">
        <DialogHeader>
          <DialogTitle className="text-gray-900 dark:text-white">Bill Request Details</DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-gray-400">
            {request && format(new Date(request.requestedAt), 'MMM dd, yyyy HH:mm')}
          </DialogDescription>
        </DialogHeader>

        {request && request.order && (
          <div className="space-y-6">
            {/* Request Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Status</p>
                <Badge className={getStatusColor(request.status)}>{request.status}</Badge>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Priority</p>
                <p className={`font-medium ${getPriorityColor(request.priority)}`}>
                  {request.priority}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Table</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {request.table?.number ? `Table ${request.table.number}` : 'N/A'}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 dark:text-gray-400">Requested By</p>
                <p className="font-medium text-gray-900 dark:text-white">
                  {request.requestedBy?.firstName} {request.requestedBy?.lastName}
                </p>
              </div>
              {request.processedBy && (
                <>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Processed By</p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {request.processedBy.firstName} {request.processedBy.lastName}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600 dark:text-gray-400">Processed At</p>
                    <p className="font-medium text-gray-900 dark:text-white">
                      {request.processedAt &&
                        format(new Date(request.processedAt), 'MMM dd, yyyy HH:mm')}
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Order Details */}
            <div className="border-t border-gray-200 dark:border-[#283044] pt-4">
              <h3 className="font-semibold mb-3 text-gray-900 dark:text-white">Order Information</h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Order Number</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {request.order.orderNumber}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400">Order Status</p>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {request.order.status}
                  </p>
                </div>
              </div>

              {/* Order Items */}
              <div className="space-y-2 mb-4">
                <h4 className="font-medium text-sm text-gray-900 dark:text-white">Items</h4>
                {(request.order.items || []).map((item: any) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-[#141b2b] border dark:border-[#283044] rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {item.menuItem?.name || item.name || 'Unknown Item'}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        Qty: {item.quantity}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900 dark:text-[#eab308]">
                        Br {(item.subtotal || 0).toFixed(2)}
                      </p>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        @ Br {(item.price || 0).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Totals */}
              <div className="border-t border-gray-200 dark:border-[#283044] pt-3 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Subtotal</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {request.order.subtotal?.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600 dark:text-gray-400">Tax</span>
                  <span className="font-medium text-gray-900 dark:text-white">
                    Br {request.order.tax?.toFixed(2)}
                  </span>
                </div>
                {request.order.serviceCharge > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600 dark:text-gray-400">Service Charge</span>
                    <span className="font-medium text-gray-900 dark:text-white">
                      Br {request.order.serviceCharge.toFixed(2)}
                    </span>
                  </div>
                )}
                {request.order.discount > 0 && (
                  <div className="flex justify-between text-sm text-red-600 dark:text-red-400">
                    <span>Discount</span>
                    <span className="font-medium">
                      -Br {request.order.discount.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200 dark:border-[#283044] text-gray-900 dark:text-[#eab308]">
                  <span className="text-gray-900 dark:text-white">Total</span>
                  <span>Br {request.order.total?.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Notes */}
            {request.notes && !/^[0-9a-f-]{36}$/i.test(request.notes.trim()) && (
              <div className="border-t border-gray-200 dark:border-[#283044] pt-4">
                <h3 className="font-semibold mb-2 text-gray-900 dark:text-white">Notes</h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">{request.notes}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-4 border-t border-gray-200 dark:border-[#283044]">
              {request.status === BillRequestStatus.PENDING && (
                <>
                  <Button
                    onClick={() => {
                      onProcess(request.id);
                      onOpenChange(false);
                    }}
                    className="flex-1 bg-blue-600 hover:bg-blue-700 cursor-pointer"
                  >
                    <Loader2 className="w-4 h-4 mr-2" />
                    Start Processing
                  </Button>
                  <Button
                    onClick={() => {
                      onOpenChange(false);
                      onProcessAndGenerate(request);
                    }}
                    className="flex-1 bg-purple-600 hover:bg-purple-700 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Generate Bill
                  </Button>
                </>
              )}

              {request.status === BillRequestStatus.PROCESSING && (
                <>
                  <Button
                    onClick={() => {
                      onOpenChange(false);
                      onGenerateBill(request);
                    }}
                    className="flex-1 bg-purple-600 hover:bg-purple-700 cursor-pointer"
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Generate & Print Bill
                  </Button>
                  <Button
                    onClick={() => onComplete(request.id)}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Mark as Completed
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => onCancel(request.id)}
                    className="cursor-pointer"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
