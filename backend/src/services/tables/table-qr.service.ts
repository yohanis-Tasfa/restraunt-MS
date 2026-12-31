import prisma from '../../config/database';
import { ApiError } from '../../utils/ApiError';
import {
  generateQRCodeBuffer,
  generateTableQRCode,
  regenerateTableQRCode,
} from '../../utils/qrcode';

export class TableQrService {
  async generateQRCode(id: string) {
    const table = await prisma.table.findUnique({
      where: { id },
      include: { restaurant: { select: { id: true, name: true } } },
    });

    if (!table) throw new ApiError(404, 'Table not found');

    if (table.qrCodeUrl && table.qrCodeData) {
      return {
        id: table.id,
        number: table.number,
        qrCodeUrl: table.qrCodeUrl,
        qrCodeData: table.qrCodeData,
        message: 'QR code already exists. Use regenerate endpoint to create a new one.',
      };
    }

    const qrCodeResult = await generateTableQRCode(table.id, table.number, table.restaurantId);
    const updated = await prisma.table.update({
      where: { id },
      data: {
        qrCodeUrl: qrCodeResult.qrCodeUrl,
        qrCodeData: qrCodeResult.qrCodeData,
      },
    });

    return {
      id: updated.id,
      number: updated.number,
      qrCodeUrl: updated.qrCodeUrl,
      qrCodeData: updated.qrCodeData,
      menuUrl: qrCodeResult.menuUrl,
    };
  }

  async regenerateQRCode(id: string) {
    const table = await prisma.table.findUnique({ where: { id } });
    if (!table) throw new ApiError(404, 'Table not found');

    const qrCodeResult = await regenerateTableQRCode(
      table.id,
      table.number,
      table.restaurantId,
      table.qrCodeUrl || undefined
    );

    const updated = await prisma.table.update({
      where: { id },
      data: {
        qrCodeUrl: qrCodeResult.qrCodeUrl,
        qrCodeData: qrCodeResult.qrCodeData,
      },
    });

    return {
      id: updated.id,
      number: updated.number,
      qrCodeUrl: updated.qrCodeUrl,
      qrCodeData: updated.qrCodeData,
      menuUrl: qrCodeResult.menuUrl,
    };
  }

  async downloadQRCode(id: string) {
    const table = await prisma.table.findUnique({ where: { id } });
    if (!table) throw new ApiError(404, 'Table not found');
    if (!table.qrCodeData) {
      throw new ApiError(400, 'Table does not have a QR code. Generate one first.');
    }

    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const menuUrl = `${frontendUrl}/menu/table/${table.qrCodeData}`;
    const buffer = await generateQRCodeBuffer(menuUrl);

    return {
      buffer,
      filename: `table_${table.number}_qr.png`,
    };
  }
}

export const tableQrService = new TableQrService();
