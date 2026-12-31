import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import { verifyToken } from '../middleware/auth';

interface AuthenticatedSocket extends Socket {
  userId?: string;
  restaurantId?: string;
  role?: string;
}

class WebSocketService {
  private io: Server | null = null;
  private orderNotificationTimers: Map<string, NodeJS.Timeout[]> = new Map();
  private waiterCallTimers: Map<string, NodeJS.Timeout[]> = new Map();

  initialize(httpServer: HTTPServer) {
    this.io = new Server(httpServer, {
      cors: {
        origin: (_origin, callback) => callback(null, true),
        credentials: true,
      },
    });

    this.io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token;
        if (!token) {
          return next(new Error('Authentication error: No token provided'));
        }

        const decoded = verifyToken(token) as any;
        if (!decoded || !decoded.userId) {
          return next(new Error('Authentication error: Invalid token'));
        }

        socket.userId = decoded.userId;
        socket.restaurantId = decoded.restaurantId;
        socket.role = decoded.role;
        next();
      } catch (error) {
        console.error('WebSocket authentication error:', error);
        next(new Error('Authentication error'));
      }
    });

    this.io.on('connection', (socket: AuthenticatedSocket) => {
      console.log(`WebSocket client connected: ${socket.id} (User: ${socket.userId})`);

      if (socket.restaurantId) {
        socket.join(`restaurant:${socket.restaurantId}`);
        console.log(`Socket ${socket.id} joined restaurant:${socket.restaurantId}`);
      }

      if (socket.userId) {
        socket.join(`user:${socket.userId}`);
        console.log(`Socket ${socket.id} joined user:${socket.userId}`);
      }

      socket.on('disconnect', () => {
        console.log(`WebSocket client disconnected: ${socket.id}`);
      });

      socket.on('ping', () => {
        socket.emit('pong');
      });
    });

    console.log('WebSocket server initialized');
  }

  private emitToRestaurant(restaurantId: string | undefined, event: string, payload: any) {
    if (!this.io) return;
    if (restaurantId) {
      this.io.to(`restaurant:${restaurantId}`).emit(event, payload);
    } else {
      this.io.emit(event, payload);
    }
  }

  emitWaiterCallCreated(call: any, restaurantId?: string) {
    if (!this.io) return;

    this.emitToRestaurant(restaurantId, 'waiter-call:created', call);
    if (call.waiterId) {
      this.io.to(`user:${call.waiterId}`).emit('waiter-call:created', call);
    }

    this.scheduleWaiterCallEscalation(call, restaurantId);
  }

  scheduleWaiterCallEscalation(call: any, restaurantId?: string) {
    if (!this.io || !call?.id) return;

    this.cancelWaiterCallNotifications(call.id);

    const callId = call.id;
    const timers: NodeJS.Timeout[] = [];
    const tableLabel = call.table?.number || 'Unknown';
    const requestLabels: Record<string, string> = {
      ORDER_READY: 'Order Ready',
      BILL_REQUEST: 'Bill Request',
      CANCEL_REQUEST: 'Cancel Order Request',
      ASSISTANCE: 'Assistance',
      OTHER: 'Request',
    };
    const label = requestLabels[call.requestType] || 'Service';

    [30000, 60000, 90000].forEach((delay, index) => {
      const timer = setTimeout(() => {
        const reminderPayload = {
          call,
          message: `Reminder: Table ${tableLabel} (${label}) still waiting (${(index + 1) * 30}s)`,
          reminderCount: index + 1,
          elapsedSeconds: (index + 1) * 30,
          timestamp: new Date().toISOString(),
        };

        if (call.waiterId) {
          this.io?.to(`user:${call.waiterId}`).emit('waiter-call:reminder', reminderPayload);
        }
        this.emitToRestaurant(restaurantId, 'waiter-call:reminder', reminderPayload);
      }, delay);
      timers.push(timer);
    });

    const escalationTimer = setTimeout(() => {
      const escalationPayload = {
        call,
        message: `URGENT: Table ${tableLabel} (${label}) unanswered for 2 minutes!`,
        escalated: true,
        elapsedSeconds: 120,
        timestamp: new Date().toISOString(),
      };

      this.emitToRestaurant(restaurantId, 'waiter-call:escalation', escalationPayload);
      this.waiterCallTimers.delete(callId);
    }, 120000);

    timers.push(escalationTimer);
    this.waiterCallTimers.set(callId, timers);
  }

  emitWaiterCallBumped(call: any, restaurantId?: string) {
    if (!this.io) return;

    const tableLabel = call.table?.number || 'Unknown';
    const payload = {
      call,
      message: `Table ${tableLabel} pressed Call Waiter again!`,
      timestamp: new Date().toISOString(),
    };

    this.emitToRestaurant(restaurantId, 'waiter-call:bumped', payload);
    if (call.waiterId) {
      this.io.to(`user:${call.waiterId}`).emit('waiter-call:bumped', payload);
    }

    this.scheduleWaiterCallEscalation(call, restaurantId);
  }

  cancelWaiterCallNotifications(callId: string) {
    const timers = this.waiterCallTimers.get(callId);
    if (timers) {
      timers.forEach((timer) => clearTimeout(timer));
      this.waiterCallTimers.delete(callId);
    }
  }

  emitWaiterCallAcknowledged(call: any, restaurantId?: string) {
    if (!this.io) return;
    if (call?.id) this.cancelWaiterCallNotifications(call.id);
    this.emitToRestaurant(restaurantId, 'waiter-call:acknowledged', call);
  }

  emitWaiterCallCompleted(call: any, restaurantId?: string) {
    if (!this.io) return;
    if (call?.id) this.cancelWaiterCallNotifications(call.id);
    this.emitToRestaurant(restaurantId, 'waiter-call:completed', call);
  }

  emitWaiterCallCancelled(call: any, restaurantId?: string) {
    if (!this.io) return;
    if (call?.id) this.cancelWaiterCallNotifications(call.id);
    this.emitToRestaurant(restaurantId, 'waiter-call:cancelled', call);
  }

  emitWaiterCallUpdated(call: any, restaurantId?: string) {
    if (!this.io) return;
    this.emitToRestaurant(restaurantId, 'waiter-call:updated', call);
  }

  emitToUser(userId: string, event: string, data: any) {
    if (!this.io) return;
    this.io.to(`user:${userId}`).emit(event, data);
  }

  emitBillRequestCreated(billRequest: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      billRequest,
      message: `New bill request from Table ${billRequest.table?.number || 'N/A'}`,
      type: 'created',
    };
    this.emitToRestaurant(restaurantId, 'billRequest:created', data);
  }

  emitBillRequestProcessed(billRequest: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      billRequest,
      message: `Bill request for Table ${billRequest.table?.number || 'N/A'} is being processed`,
      type: 'processed',
    };
    this.emitToRestaurant(restaurantId, 'billRequest:processed', data);
    if (billRequest.requestedById) {
      this.io.to(`user:${billRequest.requestedById}`).emit('billRequest:processed', data);
    }
  }

  emitBillRequestCompleted(billRequest: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      billRequest,
      message: `Bill ready for Table ${billRequest.table?.number || 'N/A'}`,
      type: 'completed',
    };
    this.emitToRestaurant(restaurantId, 'billRequest:completed', data);
    if (billRequest.requestedById) {
      this.io.to(`user:${billRequest.requestedById}`).emit('billRequest:completed', data);
    }
  }

  emitBillRequestCancelled(billRequest: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      billRequest,
      message: `Bill request for Table ${billRequest.table?.number || 'N/A'} was cancelled`,
      type: 'cancelled',
    };
    this.emitToRestaurant(restaurantId, 'billRequest:cancelled', data);
    if (billRequest.requestedById) {
      this.io.to(`user:${billRequest.requestedById}`).emit('billRequest:cancelled', data);
    }
  }

  getConnectedClientsCount(): number {
    return this.io ? this.io.sockets.sockets.size : 0;
  }

  emitTipReceived(tip: any, waiterId: string, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      tip,
      message: `You received a ${tip.amount.toFixed(2)} ETB tip from ${tip.method === 'CASH' ? 'cash' : 'transfer'} payment!`,
      type: 'received',
    };
    this.io.to(`user:${waiterId}`).emit('tip:received', data);
    this.emitToRestaurant(restaurantId, 'tip:created', data);
  }

  emitTipPaid(tip: any, waiterId: string, _restaurantId?: string) {
    if (!this.io) return;
    const data = {
      tip,
      message: `Your ${tip.amount.toFixed(2)} ETB tip has been paid out!`,
      type: 'paid',
    };
    this.io.to(`user:${waiterId}`).emit('tip:paid', data);
  }

  emitOrderCreated(order: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      order,
      message: `New Order #${order.orderNumber} received for ${order.table?.number ? `Table ${order.table.number}` : order.type}`,
      type: 'created',
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'order:created', data);
  }

  emitOrderStatusUpdated(order: any, restaurantId?: string) {
    if (!this.io) return;
    const data = {
      order,
      message: `Order #${order.orderNumber} status changed to ${order.status}`,
      type: 'status_updated',
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'order:status_updated', data);
    if (order.createdById) {
      this.io.to(`user:${order.createdById}`).emit('order:status_updated', data);
    }
  }

  emitDeliveryIssue(order: any, issue: string, restaurantId?: string) {
    if (!this.io) return;
    const payload = {
      order,
      issue,
      message: `URGENT DELIVERY ISSUE: Order #${order.orderNumber} (${order.customerName || 'Customer'}) — ${issue}`,
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'delivery:issue', payload);
  }

  emitDeliveryConfirmed(order: any, restaurantId?: string) {
    if (!this.io) return;
    const payload = {
      order,
      message: `Order #${order.orderNumber} confirmed received by customer`,
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'delivery:confirmed', payload);
  }

  emitReservationCreated(reservation: any, restaurantId?: string) {
    if (!this.io) return;
    const payload = {
      reservation,
      message: `New online reservation request for ${reservation.guests} guests`,
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'reservation:created', payload);
  }

  emitDriverAssigned(order: any, driverId: string, restaurantId?: string) {
    if (!this.io) return;
    const payload = {
      order,
      driverId,
      message: `Delivery assigned: Order #${order.orderNumber} (${order.deliveryAddress || 'Customer pickup'})`,
      timestamp: new Date().toISOString(),
    };
    this.io.to(`user:${driverId}`).emit('delivery:assigned', payload);
    this.emitToRestaurant(restaurantId, 'delivery:assigned', payload);
  }

  emitOrderReady(order: any, waiterId: string, restaurantId?: string) {
    if (!this.io) return;

    const orderId = order.id;
    const timers: NodeJS.Timeout[] = [];
    const data = {
      order,
      message: `Order #${order.orderNumber} is ready! Table ${order.table?.number || 'N/A'} - ${order.itemsCount || 0} items`,
      type: 'ready',
      timestamp: new Date().toISOString(),
    };

    if (waiterId) {
      this.io.to(`user:${waiterId}`).emit('order:ready', data);
    }
    this.emitToRestaurant(restaurantId, 'order:ready', data);

    [30000, 60000, 90000].forEach((delay, index) => {
      const timer = setTimeout(() => {
        const reminderData = {
          ...data,
          message: `🔔 Reminder: Order #${order.orderNumber} still waiting! Table ${order.table?.number || 'N/A'}`,
          type: 'ready_reminder',
          reminderCount: index + 1,
        };
        if (waiterId) {
          this.io?.to(`user:${waiterId}`).emit('order:ready:reminder', reminderData);
        }
      }, delay);
      timers.push(timer);
    });

    const escalationTimer = setTimeout(() => {
      const escalationData = {
        ...data,
        message: `🚨 URGENT: Order #${order.orderNumber} has been waiting 2 minutes! Table ${order.table?.number || 'N/A'}`,
        type: 'ready_escalation',
        escalated: true,
      };
      this.emitToRestaurant(restaurantId, 'order:ready:escalation', escalationData);
      this.orderNotificationTimers.delete(orderId);
    }, 120000);

    timers.push(escalationTimer);
    this.orderNotificationTimers.set(orderId, timers);
  }

  cancelOrderNotifications(orderId: string) {
    const timers = this.orderNotificationTimers.get(orderId);
    if (timers) {
      timers.forEach((timer) => clearTimeout(timer));
      this.orderNotificationTimers.delete(orderId);
    }
  }

  emitKotPrintNeeded(
    payload: {
      order: any;
      items?: any[];
      clientOrigin?: 'MOBILE' | 'DESKTOP';
      isAddOn?: boolean;
    },
    restaurantId?: string
  ) {
    if (!this.io) return;
    const eventPayload = {
      ...payload,
      timestamp: new Date().toISOString(),
    };
    this.emitToRestaurant(restaurantId, 'kot:print_needed', eventPayload);
  }

  getIO(): Server | null {
    return this.io;
  }
}

export const websocketService = new WebSocketService();
