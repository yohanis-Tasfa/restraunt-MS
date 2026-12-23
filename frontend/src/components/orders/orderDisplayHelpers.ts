import { OrderStatus, type Order } from '../../api/orders';

export function getHandoverNextStatus(order: Order): OrderStatus {
  return order.type === 'DELIVERY' || order.type === 'TAKEAWAY' || order.type === 'ONLINE'
    ? OrderStatus.COMPLETED
    : OrderStatus.SERVED;
}

export function getHandoverButtonLabel(order: Order, compact = false): string {
  if (order.type === 'DELIVERY') {
    return compact ? 'Delivered' : 'Mark Delivered to Customer';
  }
  if (order.type === 'TAKEAWAY' || order.type === 'ONLINE') {
    return compact ? 'Picked Up' : 'Mark Picked Up';
  }
  return compact ? 'Served' : 'Mark Served to Table';
}

export function formatOrderStatusDisplay(order: Order): string {
  if (order.status === OrderStatus.HANDED_OVER) {
    if (order.type === 'DELIVERY') return 'OUT FOR DELIVERY';
    if (order.type === 'TAKEAWAY' || order.type === 'ONLINE') return 'AT COUNTER';
    return 'WITH WAITER';
  }
  return order.status;
}

export function hasOpenDeliveryIssue(order: Order): boolean {
  return Boolean(order.deliveryIssue && !order.deliveryIssueResolved);
}

export function getTransitMinutes(order: Order): number {
  if (!order.handedOverAt) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(order.handedOverAt).getTime()) / 60000));
}

export function isDeliveryOverdue(order: Order): boolean {
  return (
    order.type === 'DELIVERY' &&
    order.status === OrderStatus.HANDED_OVER &&
    getTransitMinutes(order) >= 35
  );
}

export function getOrderStatusColor(status: OrderStatus): string {
  switch (status) {
    case OrderStatus.AWAITING_VERIFICATION:
      return 'bg-amber-100 text-amber-800 border-amber-300';
    case OrderStatus.PENDING:
      return 'bg-yellow-100 text-yellow-700';
    case OrderStatus.CONFIRMED:
      return 'bg-blue-100 text-blue-700';
    case OrderStatus.PREPARING:
      return 'bg-purple-100 text-purple-700';
    case OrderStatus.READY:
      return 'bg-green-100 text-green-700';
    case OrderStatus.HANDED_OVER:
      return 'bg-cyan-100 text-cyan-800 border-cyan-300';
    case OrderStatus.SERVED:
      return 'bg-teal-100 text-teal-700';
    case OrderStatus.COMPLETED:
      return 'bg-green-100 text-green-700';
    case OrderStatus.CANCELLED:
      return 'bg-red-100 text-red-700';
    case OrderStatus.REFUNDED:
      return 'bg-rose-100 text-rose-800 border-rose-300';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}

export function getPaymentStatusColor(status: string): string {
  switch (status) {
    case 'PAID':
      return 'bg-green-100 text-green-700';
    case 'UNPAID':
      return 'bg-red-100 text-red-700';
    case 'PARTIAL':
      return 'bg-yellow-100 text-yellow-700';
    case 'REFUNDED':
      return 'bg-rose-100 text-rose-800';
    default:
      return 'bg-gray-100 text-gray-700';
  }
}
