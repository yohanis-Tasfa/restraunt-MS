import { Request, Response, NextFunction } from 'express';
import { customerSessionService } from '../services/customer-session.service';
import { getParam } from '../utils/request';

export const customerSessionController = {
  // Create or get session by table number + 4-digit Table PIN (for seated guests via landing page)
  async createOrGetSessionByTableNumber(req: Request, res: Response, next: NextFunction) {
    try {
      const { tableNumber, tablePin, customerName, customerPhone, guestCount } = req.body;

      if (!tableNumber || !tablePin) {
        return res.status(400).json({ message: 'Table number and 4-digit Table PIN are required' });
      }

      const session = await customerSessionService.createOrGetSessionByTableNumber({
        tableNumber,
        tablePin,
        customerName,
        customerPhone,
        guestCount: guestCount || 1,
      });

      return res.status(200).json(session);
    } catch (error) {
      return next(error);
    }
  },

  // Create a new customer session (when customer scans QR code)
  async createSession(req: Request, res: Response, next: NextFunction) {
    try {
      const { qrCodeData, customerName, customerPhone, guestCount } = req.body;

      if (!qrCodeData) {
        return res.status(400).json({ message: 'QR code data is required' });
      }

      const session = await customerSessionService.createSession({
        qrCodeData,
        customerName,
        customerPhone,
        guestCount: guestCount || 1,
      });

      return res.status(201).json(session);
    } catch (error) {
      return next(error);
    }
  },

  // Get session by ID
  async getSession(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const session = await customerSessionService.getSessionById(id);

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      return res.json(session);
    } catch (error) {
      return next(error);
    }
  },

  // Get session by QR code
  async getSessionByQRCode(req: Request, res: Response, next: NextFunction) {
    try {
      const qrCode = getParam(req, 'qrCode');
      const session = await customerSessionService.getSessionByQRCode(qrCode);

      if (!session) {
        return res.status(404).json({ message: 'Session not found' });
      }

      return res.json(session);
    } catch (error) {
      return next(error);
    }
  },

  // Get active unpaid order for a table (public for customers)
  async getActiveOrderByTable(req: Request, res: Response, next: NextFunction) {
    try {
      const paramVal = req.params.tableIdentifier || req.params.tableNumber || req.params.tableId;
      const tableIdentifier = Array.isArray(paramVal) ? paramVal[0] : String(paramVal || '');
      const order = await customerSessionService.getActiveOrderByTable(tableIdentifier);

      res.json({
        success: true,
        data: order,
      });
    } catch (error) {
      next(error);
    }
  },

  // Cancel active order for a table (public for table QR customers if before cooking)
  async cancelActiveOrderByTable(req: Request, res: Response, next: NextFunction) {
    try {
      const paramVal = req.params.tableIdentifier || req.params.tableNumber || req.params.tableId;
      const tableIdentifier = Array.isArray(paramVal) ? paramVal[0] : String(paramVal || '');
      const { reason } = req.body || {};

      const result = await customerSessionService.cancelActiveOrderByTable(tableIdentifier, reason);

      res.json({
        success: true,
        message: 'Order cancelled successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  },

  // Get active session for a table
  async getActiveSessionByTable(req: Request, res: Response, next: NextFunction) {
    try {
      const tableId = getParam(req, 'tableId');
      const session = await customerSessionService.getActiveSessionByTable(tableId);

      if (!session) {
        return res.status(404).json({ message: 'No active session found for this table' });
      }

      return res.json(session);
    } catch (error) {
      return next(error);
    }
  },

  // Update session (add items, update guest count, etc.)
  async updateSession(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const updateData = req.body;

      const session = await customerSessionService.updateSession(id, updateData);

      res.json(session);
    } catch (error) {
      next(error);
    }
  },

  // End session (when order is completed or customer leaves)
  async endSession(req: Request, res: Response, next: NextFunction) {
    try {
      const id = getParam(req, 'id');
      const session = await customerSessionService.endSession(id);

      res.json(session);
    } catch (error) {
      next(error);
    }
  },

  // Get all sessions with filters
  async getSessions(req: Request, res: Response, next: NextFunction) {
    try {
      const {
        tableId,
        status,
        startDate,
        endDate,
        page = 1,
        limit = 20,
      } = req.query;

      const result = await customerSessionService.getSessions({
        tableId: tableId as string,
        status: status as 'ACTIVE' | 'COMPLETED' | 'ABANDONED',
        startDate: startDate as string,
        endDate: endDate as string,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  // Get session statistics
  async getSessionStats(req: Request, res: Response, next: NextFunction) {
    try {
      const { restaurantId, startDate, endDate } = req.query;

      const stats = await customerSessionService.getSessionStats({
        restaurantId: (restaurantId as string) || req.user?.restaurantId,
        startDate: startDate as string,
        endDate: endDate as string,
      });

      res.json(stats);
    } catch (error) {
      next(error);
    }
  },
};
