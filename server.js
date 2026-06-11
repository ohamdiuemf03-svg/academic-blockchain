import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { errorHandler, notFoundHandler } from './src/middleware/errorHandler.js';
import { AppError } from './src/utils/AppError.js';

import rolesRouter from './src/routes/roles.js';
import announcementsRouter from './src/routes/announcements.js';
import acknowledgmentsRouter from './src/routes/acknowledgments.js';
import documentsRouter from './src/routes/documents.js';
import chatRouter from './src/routes/chat.js';
import analyticsRouter from './src/routes/analytics.js';
import verifyRouter from './src/routes/verify.js';
import { getConfig } from './src/controllers/configController.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

// ── Security / Performance middleware ──────────────────────────
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            'script-src': ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
            'script-src-attr': ["'unsafe-inline'"],
            'style-src': ["'self'", "'unsafe-inline'"],
            'connect-src': ["'self'", 'http://127.0.0.1:8545', 'http://localhost:8545'],
            'img-src': ["'self'", 'data:'],
            'upgrade-insecure-requests': null
        }
    }
}));
app.use('/vendor/ethers', express.static(join(__dirname, 'node_modules', 'ethers', 'dist')));
app.use(compression());
app.use(cors());

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        error: { code: 'RATE_LIMIT', message: 'Trop de requêtes, réessayez plus tard.' }
    }
});

app.use('/api', apiLimiter);
app.use(express.json({ limit: '1mb' }));
app.use(express.static(join(__dirname, 'public')));

// ── Transaction signing architecture ──────────────────────────
// The walletClient in blockchain.js uses the ADMIN private key.
// Routes requiring specific roles (publishAnnouncement, acknowledge,
// registerDocument) will FAIL if called via backend because the
// admin is not a professor/student. These operations are designed
// to be sent from the FRONTEND via MetaMask, where the user's own
// wallet provides the correct msg.sender.
//
// Backend POST routes for these operations exist as fallback
// (admin-relay pattern), but will only work if the admin key
// also holds the required on-chain role. For production, replace
// with a proper relayer or use MetaMask-only flow.
// ─────────────────────────────────────────────────────────────

// ── Official specification routes (cahier des charges) ─────────
app.post('/api/announcement', (req, res, next) => {
    req.url = '/api/announcements';
    app.handle(req, res, next);
});

app.post('/api/document', (req, res, next) => {
    req.url = '/api/documents';
    app.handle(req, res, next);
});

app.post('/api/chat', (req, res, next) => {
    req.url = '/api/ask';
    app.handle(req, res, next);
});

// ── API routes ─────────────────────────────────────────────────
app.use('/api/roles', rolesRouter);
app.use('/api/announcements', announcementsRouter);
app.use('/api/acknowledge', acknowledgmentsRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/ask', chatRouter);
app.use('/api/verify', verifyRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/config', getConfig);

// ── Block info (for analytics) ─────────────────────────────────
app.get('/api/blockinfo', async (req, res, next) => {
    try {
        const { publicClient } = await import('./src/blockchain/client.js');
        const block = await publicClient.getBlock();
        res.json({ success: true, blockNumber: Number(block.number) });
    } catch (error) {
        next(new AppError('Failed to get block info', 500, 'BLOCK_INFO_ERROR'));
    }
});

// ── Error handling ─────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ── Start server ───────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`✅ Server running on http://localhost:${PORT}`);
});
