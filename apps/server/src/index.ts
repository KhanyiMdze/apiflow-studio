import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { config } from 'dotenv';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { migrate } from './db/migrate.js';
import { bootstrapAdmin } from './auth/bootstrap.js';
import { projectRoutes } from './routes/projects.js';
import { workflowRoutes } from './routes/workflows.js';
import { runtimeRoutes } from './routes/runtime.js';
import { authRoutes } from './routes/auth.js';
import { adminRoutes } from './routes/admin.js';
import { connectionRoutes } from './routes/connections.js';
import { googleAuthRoutes } from './routes/googleAuth.js';
import { templateRoutes } from './routes/templates.js';

const envPath = existsSync(resolve(process.cwd(), '.env'))
  ? resolve(process.cwd(), '.env')
  : resolve(process.cwd(), '../../.env');

config({ path: envPath });

if (!process.env.DATABASE_URL) {
  throw new Error(`DATABASE_URL not set. Checked: ${envPath}`);
}

const app = Fastify({
  logger: true,
  bodyLimit: 1024 * 256, // 256 KB — prevents huge workflow JSON uploads
  trustProxy: true,      // respects X-Forwarded-Proto / X-Forwarded-Host behind nginx/OpenShift
});

// CORS — env-driven origin list (comma separated); falls back to "*" in dev only
const corsEnv = process.env.CORS_ORIGIN?.trim();
const corsOrigin = corsEnv
  ? corsEnv.split(',').map((s) => s.trim())
  : process.env.NODE_ENV === 'production'
  ? ['https://apiflow-web-khanyisa-mdze-dev.apps.rm1.0a51.p1.openshiftapps.com']
  : true;

await app.register(cors, { origin: corsOrigin });

// Security headers — CSP disabled because the SPA handles its own via nginx
await app.register(helmet, {
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
});

// Global rate limit — 300 req / minute per IP
await app.register(rateLimit, {
  global: true,
  max: 300,
  timeWindow: '1 minute',
});

// OpenAPI / Swagger UI at /api/docs
await app.register(swagger, {
  openapi: {
    info: {
      title: 'APIFlow Studio Management API',
      description: 'Visual API development platform — management endpoints',
      version: '1.0.0',
    },
    servers: [{ url: '/api' }],
  },
});

await app.register(swaggerUi, {
  routePrefix: '/api/docs',
});

app.get('/health', async () => ({ status: 'ok' }));

await app.register(authRoutes, { prefix: '/api' });
await app.register(googleAuthRoutes, { prefix: '/api' });
await app.register(adminRoutes, { prefix: '/api' });
await app.register(projectRoutes, { prefix: '/api' });
await app.register(workflowRoutes, { prefix: '/api' });
await app.register(runtimeRoutes, { prefix: '/api' });
await app.register(connectionRoutes, { prefix: '/api' });
await app.register(templateRoutes, { prefix: '/api' });

const port = Number(process.env.PORT ?? 3001);

await migrate();
await bootstrapAdmin();
await app.listen({ port, host: '0.0.0.0' });
console.log(`[server] listening on http://localhost:${port}`);
