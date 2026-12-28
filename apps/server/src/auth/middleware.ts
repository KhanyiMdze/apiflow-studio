import type { FastifyReply, FastifyRequest } from 'fastify';
import { verifyToken, type AuthPayload } from './jwt.js';

declare module 'fastify' {
    interface FastifyRequest {
        user?: AuthPayload;
    }
}

export async function requireAuth(req: FastifyRequest, reply: FastifyReply) {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
        return reply.code(401).send({ error: 'unauthorized', message: 'Missing or invalid token' });
    }
    const token = header.slice('Bearer '.length);
    const payload = verifyToken(token);
    if (!payload) {
        return reply.code(401).send({ error: 'unauthorized', message: 'Invalid or expired token' });
    }
    req.user = payload;
}

export async function requireAdmin(req: FastifyRequest, reply: FastifyReply) {
    await requireAuth(req, reply);
    if (reply.sent) return;
    if (req.user?.role !== 'admin') {
        return reply.code(403).send({ error: 'forbidden', message: 'Admin access required' });
    }
}