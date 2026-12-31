import { Request, Response, NextFunction } from 'express';
import { waiterCallService } from '../services/waiter-call.service';
import { getParam } from '../utils/request';

export const waiterCallController = {
  // Create a new waiter call (customer calls waiter)
  async createCall(req: Request, res: Response, next: NextFunction) {
    try {
      const { sessionId, requestType, selectedItems, deviceId } = req.body;

      if (!sessionId) {
        return res.status(400).json({ message: 'Session ID is required' });
      }

      const forwardedFor = req.headers['x-forwarded-for'];
      const clientIp = Array.isArray(forwardedFor)
        ? forwardedFor[0]
        : typeof forwardedFor === 'string'
        ? forwardedFor.split(',')[0].trim()
        : req.ip || 'unknown';

      const headerDeviceId = req.headers['x-device-id'];
      const resolvedDeviceId =
        typeof deviceId === 'string' && deviceId.trim()
          ? deviceId.trim()
          : typeof headerDeviceId === 'string' && headerDeviceId.trim()
          ? headerDeviceId.trim()
          : undefined;

      const call = await waiterCallService.createCall({
        sessionId,
        requestType: requestType || 'ASSISTANCE',
        selectedItems,
        callerInfo: {
          deviceId: resolvedDeviceId,
          ip: clientIp,
          ua: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
        },
      });

      const statusCode = (call as any)?.bumped ? 200 : 201;
      return res.status(statusCode).json(call);
    } catch (error) {
      return next(error);
    }
  },

  // Get call by ID
  async getCall(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const call = await waiterCallService.getCallById(id);

      if (!call) {
        return res.status(404).json({ message: 'Waiter call not found' });
      }

      return res.json(call);
    } catch (error) {
      return next(error);
    }
  },

  // Get calls for a waiter
  async getCallsForWaiter(req: Request, res: Response, next: NextFunction) {
    try {
      const waiterId = getParam(req, 'waiterId');
      const { status } = req.query;

      const calls = await waiterCallService.getCallsForWaiter(
        waiterId,
        status as 'PENDING' | 'ACKNOWLEDGED' | 'COMPLETED' | 'CANCELLED'
      );

      res.json(calls);
    } catch (error) {
      next(error);
    }
  },

  // Get calls for a session
  async getCallsForSession(req: Request, res: Response, next: NextFunction) {
    try {
      const sessionId = getParam(req, 'sessionId');
      const calls = await waiterCallService.getCallsForSession(sessionId);

      res.json(calls);
    } catch (error) {
      next(error);
    }
  },

  // Update call status (waiter acknowledges or completes)
  async updateCallStatus(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { status, notes } = req.body;
      const waiterId = req.user?.id;

      if (!status) {
        return res.status(400).json({ message: 'Status is required' });
      }

      const call = await waiterCallService.updateCallStatus(id, status, waiterId, notes);

      return res.json(call);
    } catch (error) {
      return next(error);
    }
  },

  // Cancel call
  async cancelCall(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { reason } = req.body;

      const call = await waiterCallService.cancelCall(id, reason);

      res.json(call);
    } catch (error) {
      next(error);
    }
  },

  // Mark call as fake/prank and block caller temporarily
  async markFakeCall(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { reason } = req.body || {};
      const staffName = req.user
        ? `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim()
        : undefined;

      const call = await waiterCallService.markFakeCall(id, staffName, reason);

      res.json(call);
    } catch (error) {
      next(error);
    }
  },

  // Get pending calls for the restaurant
  async getPendingCallsByRestaurant(req: Request, res: Response, next: NextFunction) {
    try {
      const restaurantId = req.user?.restaurantId;
      const calls = await waiterCallService.getPendingCallsByRestaurant(restaurantId);

      res.json(calls);
    } catch (error) {
      next(error);
    }
  },

  // Get call statistics
  async getCallStats(req: Request, res: Response, next: NextFunction) {
    try {
      const { waiterId, restaurantId, startDate, endDate } = req.query;

      const stats = await waiterCallService.getCallStats({
        waiterId: waiterId as string,
        restaurantId: (restaurantId as string) || req.user?.restaurantId,
        startDate: startDate as string,
        endDate: endDate as string,
      });

      res.json(stats);
    } catch (error) {
      next(error);
    }
  },

  // Get all calls with filters
  async getAllCalls(req: Request, res: Response, next: NextFunction) {
    try {
      const { status, requestType, tableId, waiterId, startDate, endDate, limit, offset } = req.query;
      const restaurantId = req.user?.restaurantId;

      const result = await waiterCallService.getAllCalls({
        status: status as any,
        requestType: requestType as any,
        tableId: tableId as string,
        waiterId: waiterId as string,
        restaurantId: restaurantId as string,
        startDate: startDate as string,
        endDate: endDate as string,
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  // Get active calls (PENDING or ACKNOWLEDGED)
  async getActiveCalls(req: Request, res: Response, next: NextFunction) {
    try {
      const restaurantId = req.user?.restaurantId;
      const calls = await waiterCallService.getActiveCalls(restaurantId);

      res.json(calls);
    } catch (error) {
      next(error);
    }
  },

  // Get calls for a table
  async getCallsForTable(req: Request, res: Response, next: NextFunction) {
    try {
      const tableId = getParam(req, 'tableId');
      const calls = await waiterCallService.getCallsForTable(tableId);

      res.json(calls);
    } catch (error) {
      next(error);
    }
  },

  // Acknowledge call
  async acknowledgeCall(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { notes } = req.body;
      const waiterId = req.user?.id;

      const call = await waiterCallService.updateCallStatus(id, 'ACKNOWLEDGED', waiterId, notes);

      res.json(call);
    } catch (error) {
      next(error);
    }
  },

  // Complete call
  async completeCall(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { notes } = req.body;
      const waiterId = req.user?.id;

      const call = await waiterCallService.updateCallStatus(id, 'COMPLETED', waiterId, notes);

      res.json(call);
    } catch (error) {
      next(error);
    }
  },

  // Update call notes
  async updateNotes(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const { notes } = req.body;

      const call = await waiterCallService.updateNotes(id, notes);

      res.json(call);
    } catch (error) {
      next(error);
    }
  },
};
