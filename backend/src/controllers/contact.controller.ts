import { Request, Response } from 'express';
import { asyncHandler } from '../utils/asyncHandler';
import { ApiResponse } from '../utils/ApiResponse';
import { ApiError } from '../utils/ApiError';
import emailService from '../services/email.service';

export const submitContactInquiry = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, phone, message } = req.body || {};

  if (!name || !String(name).trim() || !email || !String(email).trim() || !message || !String(message).trim()) {
    throw new ApiError(400, 'Name, email, and message are required');
  }

  const trimmedEmail = String(email).trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    throw new ApiError(400, 'Please enter a valid email address');
  }

  const result = await emailService.sendContactInquiry({
    name: String(name).trim(),
    email: trimmedEmail,
    phone: phone ? String(phone).trim() : undefined,
    message: String(message).trim(),
  });

  res.status(200).json(
    new ApiResponse(
      200,
      { sent: result.success, simulated: result.simulated },
      'Message received! Our team will get back to you soon.'
    )
  );
});
