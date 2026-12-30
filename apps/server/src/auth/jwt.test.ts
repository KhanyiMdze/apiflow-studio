import { describe, it, expect } from 'vitest';
import { signToken, verifyToken } from './jwt.js';

describe('JWT sign/verify', () => {
    it('signs and verifies a token round-trip', () => {
        const token = signToken({
            sub: 'user-123',
            email: 'khanyi@test.com',
            role: 'admin',
            displayName: 'Khanyi',
        });

        const decoded = verifyToken(token);
        expect(decoded).not.toBeNull();
        expect(decoded?.sub).toBe('user-123');
        expect(decoded?.email).toBe('khanyi@test.com');
        expect(decoded?.role).toBe('admin');
        expect(decoded?.displayName).toBe('Khanyi');
    });

    it('rejects a tampered token', () => {
        const token = signToken({
            sub: 'user-1',
            email: 'a@b.com',
            role: 'user',
            displayName: 'A',
        });
        const tampered = token.slice(0, -5) + 'xxxxx';
        const decoded = verifyToken(tampered);
        expect(decoded).toBeNull();
    });

    it('rejects garbage', () => {
        expect(verifyToken('not-a-token')).toBeNull();
        expect(verifyToken('')).toBeNull();
        expect(verifyToken('a.b.c')).toBeNull();
    });
});