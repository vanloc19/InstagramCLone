import express from 'express';
import dotenv from 'dotenv';
import http from 'http';
import applyMiddlewares from './middlewares/cors.middleware.js';
import connectDB from './config/db.config.js';
import routes from './routes/index.routes.js';
import { initSocket } from './middlewares/socket.middleware.js';
import cron from 'node-cron';
import { archiveExpiredStories } from './helper/ScanStory.js';
import compression from './middlewares/compression.middleware.js';
import helmet from './middlewares/helmet.middleware.js';
import cache from './middlewares/cache.middleware.js';

dotenv.config();

const app = express();
const server = http.createServer(app);

// Trust Cloudflare + Nginx + Render reverse proxy hops for accurate req.ip and secure cookies
const trustProxyRaw = process.env.TRUST_PROXY_HOPS;
if (trustProxyRaw === 'true') {
  app.set('trust proxy', true);
} else if (trustProxyRaw === 'false') {
  app.set('trust proxy', false);
} else {
  const hops = Number.parseInt(
    trustProxyRaw || (process.env.NODE_ENV === 'production' ? '2' : '1'),
    10
  );
  app.set('trust proxy', Number.isNaN(hops) ? 1 : hops);
}

// Khởi tạo Socket.IO
initSocket(server);

// Kết nối database
connectDB();

// Áp dụng middleware
applyMiddlewares(app);
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(compression());
// app.use(cache('2 minutes'));
// Đã tắt cache toàn cục để các route luôn trả về dữ liệu mới nhất

// Chỉ parse JSON cho các method có body
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    express.json()(req, res, next);
  } else {
    next();
  }
});

// Áp dụng routes
app.use(routes);

// Health check endpoint for Render Free & Nginx gateway
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'instagram-clone-api',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.head('/health', (req, res) => {
  res.status(200).end();
});

// Route test
app.get('/', (req, res) => {
  res.send('API Instagram Clone đang hoạt động');
});

app.head('/', (req, res) => {
  res.status(200).end();
});

// Đặt cron job để tự động archive story hết hạn mỗi phút
cron.schedule('* * * * *', async () => {
  await archiveExpiredStories();
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`🚀 Server đang chạy trên cổng ${PORT}`);
});

export default app;