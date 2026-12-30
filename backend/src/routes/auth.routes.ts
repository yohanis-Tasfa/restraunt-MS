import { Router } from 'express';
import * as authController from '../controllers/auth.controller';
import { authenticate } from '../middleware/auth';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();
const authAttemptLimiter = rateLimiter(15 * 60 * 1000, 20);
const passwordResetLimiter = rateLimiter(15 * 60 * 1000, 10);

router.post('/register', authAttemptLimiter, authController.register);
router.post('/login', authAttemptLimiter, authController.login);
router.post('/forgot-password', passwordResetLimiter, authController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, authController.resetPasswordWithToken);
router.post('/refresh', authAttemptLimiter, authController.refreshToken);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

export default router;
