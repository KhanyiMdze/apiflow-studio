import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

const KEY = scryptSync(
    process.env.SECRETS_KEY ?? process.env.JWT_SECRET ?? 'dev-insecure-secret-change-me',
    'apiflow-salt',
    32
);

const ALG = 'aes-256-gcm';

export function encryptSecret(plain: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv(ALG, KEY, iv);
    const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [iv.toString('base64'), tag.toString('base64'), enc.toString('base64')].join('.');
}

export function decryptSecret(payload: string): string {
    const [ivB64, tagB64, encB64] = payload.split('.');
    if (!ivB64 || !tagB64 || !encB64) throw new Error('Malformed secret');
    const iv = Buffer.from(ivB64, 'base64');
    const tag = Buffer.from(tagB64, 'base64');
    const enc = Buffer.from(encB64, 'base64');
    const decipher = createDecipheriv(ALG, KEY, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
}