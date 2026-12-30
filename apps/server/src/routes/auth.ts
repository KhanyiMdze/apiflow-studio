import type { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { signToken } from '../auth/jwt.js';
import { requireAuth } from '../auth/middleware.js';
import { z } from 'zod';

const RegisterBody = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    displayName: z.string().min(1).max(80),
});

const LoginBody = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

export async function authRoutes(app: FastifyInstance) {
    app.post(
        '/auth/register',
        { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
        async (req, reply) => {
            const parsed = RegisterBody.safeParse(req.body);
            if (!parsed.success) {
                return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
            }
            const { email, password, displayName } = parsed.data;
            const normalizedEmail = email.trim().toLowerCase();

            const existing = await pool.query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
            if (existing.rows[0]) {
                return reply.code(409).send({ error: 'email_taken', message: 'Email already registered' });
            }

            const hash = await bcrypt.hash(password, 10);
            const { rows } = await pool.query(
                "INSERT INTO users (email, password_hash, display_name, role) VALUES ($1, $2, $3, 'user') RETURNING id, email, display_name, role",
                [normalizedEmail, hash, displayName]
            );
            const user = rows[0];
            const token = signToken({
                sub: user.id,
                email: user.email,
                role: user.role,
                displayName: user.display_name,
            });

            return reply.code(201).send({
                token,
                user: { id: user.id, email: user.email, displayName: user.display_name, role: user.role },
            });
        }
    );

    app.post(
        '/auth/login',
        { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
        async (req, reply) => {
            const parsed = LoginBody.safeParse(req.body);
            if (!parsed.success) {
                return reply.code(400).send({ error: 'validation_failed', details: parsed.error.flatten() });
            }
            const { email, password } = parsed.data;
            const normalizedEmail = email.trim().toLowerCase();

            const { rows } = await pool.query(
                'SELECT id, email, password_hash, display_name, role, active FROM users WHERE email = $1',
                [normalizedEmail]
            );
            const user = rows[0];
            if (!user || !(await bcrypt.compare(password, user.password_hash))) {
                return reply.code(401).send({ error: 'invalid_credentials', message: 'Email or password is incorrect' });
            }
            if (!user.active) {
                return reply.code(403).send({ error: 'account_disabled', message: 'Account is disabled. Contact admin.' });
            }

            const token = signToken({
                sub: user.id,
                email: user.email,
                role: user.role,
                displayName: user.display_name,
            });
            return {
                token,
                user: { id: user.id, email: user.email, displayName: user.display_name, role: user.role },
            };
        }
    );

    app.get('/auth/me', { preHandler: requireAuth }, async (req) => {
        const { rows } = await pool.query(
            'SELECT id, email, display_name, role, created_at FROM users WHERE id = $1',
            [req.user!.sub]
        );
        const u = rows[0];
        return {
            user: u
                ? { id: u.id, email: u.email, displayName: u.display_name, role: u.role, createdAt: u.created_at }
                : null,
        };
    });
}