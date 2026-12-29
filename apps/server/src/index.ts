import Fastify from 'fastify';
import cors from '@fastify/cors';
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

const app = Fastify({ logger: true });

await app.register(cors, { origin: true });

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