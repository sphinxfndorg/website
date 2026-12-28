import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createHardenedAuthRouter } from './server/auth/hardenedAuthRoutes.js';
import { createIcoRouter, handlePublicTreasuryRequest } from './server/ico/icoRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Baseline security response headers (no X-Frame-Options so iframe preview stays compatible)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  const expressPortalApiEnabled =
    !isProduction || process.env.ENABLE_EXPRESS_PORTAL_API === 'true';

  if (expressPortalApiEnabled) {
    // Mount secured User + Owner authentication API
    app.use('/api/auth/hardened', createHardenedAuthRouter());

    // Mount server-authoritative 3-batch ICO, public key binding, and mainnet claim API
    app.use('/api/ico', createIcoRouter());
  } else {
    const disabledHandler = (_req: Request, res: Response) => {
      res.status(503).json({
        code: 'EXPRESS_PORTAL_DISABLED_IN_PRODUCTION',
        error:
          'Production auth and payment routes are served by the Cloudflare Worker backend (worker/main.js + D1). Express auth/money endpoints are disabled unless ENABLE_EXPRESS_PORTAL_API=true.',
      });
    };
    app.use('/api/auth/hardened', disabledHandler);
    app.use('/api/ico', disabledHandler);
  }

  // Public real-time treasury balance & stage sales summary (no PII)
  app.get('/api/public/treasury', handlePublicTreasuryRequest);

  // Simple health check
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      backendRole: isProduction && !expressPortalApiEnabled ? 'static-only' : 'express-portal',
      productionBackend: 'cloudflare-worker-d1',
      expressPortalApiEnabled,
    });
  });

  // Safe error handler (prevents malformed JSON or unexpected errors from leaking stack traces)
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, _next: NextFunction) => {
    if (err.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    console.error('[Sphinx] Unhandled server error:', err.message);
    res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: 'An unexpected server error occurred.',
    });
  });

  // Mount static directories for sub-sites and assets
  const rootDir = path.resolve(__dirname, '..');
  app.use('/fnd', express.static(path.join(rootDir, 'fnd')));
  app.use('/wp', express.static(path.join(rootDir, 'wp')));
  app.use('/blocks', express.static(path.join(rootDir, 'blocks')));
  app.use('/images', express.static(path.join(rootDir, 'images')));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: __dirname,
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        // Share the HTTP server so Vite 8 does not emit a broken fallback
        // hmrPort=24678 WebSocket target in @vite/client.
        ws: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, '../dist');
    const spaHits = new Map<string, { count: number; resetAt: number }>();
    const spaRateLimit = (req: Request, res: Response, next: NextFunction) => {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const now = Date.now();
      const entry = spaHits.get(ip);
      if (!entry || entry.resetAt <= now) {
        spaHits.set(ip, { count: 1, resetAt: now + 60_000 });
        next();
        return;
      }
      entry.count += 1;
      if (entry.count > 300) {
        res.status(429).send('Too many requests.');
        return;
      }
      next();
    };
    app.use(express.static(distDir));
    app.use(spaRateLimit, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sphinx] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
