import { createHmac, timingSafeEqual } from 'node:crypto';

export type AuthPayload = {
    sub: string;
    email: string;
    role: 'admin' | 'user';
    displayName: string;
    iat?: number;
    exp?: number;
};

const SECRET = process.env.JWT_SECRET ?? 'dev-insecure-secret-change-me';
const SEVEN_DAYS_SEC = 7 * 24 * 60 * 60;

function base64UrlEncode(input: string | Buffer): string {
    const buf = typeof input === 'string' ? Buffer.from(input, 'utf8') : input;
    return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
    const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
    return Buffer.from(padded, 'base64').toString('utf8');
}

function signData(data: string): string {
    return base64UrlEncode(createHmac('sha256', SECRET).update(data).digest());
}

export function signToken(payload: AuthPayload): string {
    const now = Math.floor(Date.now() / 1000);
    const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = base64UrlEncode(
        JSON.stringify({ ...payload, iat: now, exp: now + SEVEN_DAYS_SEC })
    );
    const signature = signData(`${header}.${body}`);
    return `${header}.${body}.${signature}`;
}

export function verifyToken(token: string): AuthPayload | null {
    try {
        const parts = token.split('.');
        if (parts.length !== 3) return null;
        const [header, body, signature] = parts;

        const expected = signData(`${header}.${body}`);
        const a = Buffer.from(signature);
        const b = Buffer.from(expected);
        if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

        const parsed = JSON.parse(base64UrlDecode(body)) as AuthPayload;
        if (typeof parsed.exp === 'number' && parsed.exp < Math.floor(Date.now() / 1000)) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}