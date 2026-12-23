import { Router } from 'express';
import { submitContactInquiry } from '../controllers/contact.controller';
import { rateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Public contact inquiry endpoint with strict rate limiting
router.post('/', rateLimiter(15 * 60 * 1000, 10), submitContactInquiry);

export default router;
