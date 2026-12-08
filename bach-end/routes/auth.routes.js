import express from 'express';
import {
  login,
  logout,
  checkAuth,
  refreshSession,
  exchangeOAuthCode,
  register,
  googleAuth,
  googleAuthStart,
  googleAuthCallback,
} from '../controllers/auth.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { createRateLimiter } from '../middlewares/rateLimit.middleware.js';

const router = express.Router();

const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Bạn đã thử đăng nhập quá nhiều lần, vui lòng đợi ít phút',
});

const registerLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Quá nhiều yêu cầu đăng ký, vui lòng thử lại sau ít phút',
});

const refreshLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 90,
});

router.post('/login', loginLimiter, login);
router.post('/register', registerLimiter, register);
router.post('/refresh', refreshLimiter, refreshSession);
router.post('/oauth/exchange', refreshLimiter, exchangeOAuthCode);
router.post('/logout', logout);
router.get('/check', verifyToken, checkAuth);
router.post('/google', loginLimiter, googleAuth);
router.get('/google/start', googleAuthStart);
router.get('/google/callback', googleAuthCallback);

export default router;