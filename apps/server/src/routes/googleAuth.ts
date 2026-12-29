import type { FastifyInstance } from 'fastify';
import { pool } from '../db/pool.js';
import { signToken } from '../auth/jwt.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v3/userinfo';

type GoogleTokenResponse = {
    access_token?: string;
    error?: string;
    error_description?: string;
};

type GoogleUserInfo = {
    sub: string;
    email: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
};

export async function googleAuthRoutes(app: FastifyInstance) {
    // 1. Redirect user to Google's consent screen
    app.get('/auth/google', async (req, reply) => {
        const clientId = process.env.GOOGLE_CLIENT_ID;
        const redirectUri = process.env.GOOGLE_REDIRECT_URI;
        if (!clientId || !redirectUri) {
            return reply.code(500).send({ error: 'google_oauth_not_configured' });
        }

        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            response_type: 'code',
            scope: 'openid email profile',
            access_type: 'online',
            prompt: 'select_account',
        });

        return reply.redirect(`${GOOGLE_AUTH_URL}?${params.toString()}`);
    });

    // 2. Handle callback from Google
    app.get('/auth/google/callback', async (req, reply) => {
        const frontendUrl = process.env.FRONTEND_URL ?? 'http://localhost:5173';
        const clientId = process.env.GOOGLE_CLIENT_ID;
        const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
        const redirectUri = process.env.GOOGLE_REDIRECT_URI;

        const { code, error } = req.query as { code?: string; error?: string };

        if (error || !code) {
            return reply.redirect(`${frontendUrl}/login?error=google_cancelled`);
        }
        if (!clientId || !clientSecret || !redirectUri) {
            return reply.redirect(`${frontendUrl}/login?error=google_not_configured`);
        }

        try {
            // Exchange code for token
            const tokenRes = await fetch(GOOGLE_TOKEN_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code,
                    client_id: clientId,
                    client_secret: clientSecret,
                    redirect_uri: redirectUri,
                    grant_type: 'authorization_code',
                }),
            });
            const tokenData = (await tokenRes.json()) as GoogleTokenResponse;

            if (!tokenData.access_token) {
                return reply.redirect(
                    `${frontendUrl}/login?error=${encodeURIComponent(
                        tokenData.error_description ?? tokenData.error ?? 'token_exchange_failed'
                    )}`
                );
            }

            // Fetch Google user profile
            const userRes = await fetch(GOOGLE_USERINFO_URL, {
                headers: { Authorization: `Bearer ${tokenData.access_token}` },
            });
            const gUser = (await userRes.json()) as GoogleUserInfo;

            if (!gUser.email) {
                return reply.redirect(`${frontendUrl}/login?error=no_email_from_google`);
            }

            const email = gUser.email.toLowerCase();
            const displayName = gUser.name ?? email.split('@')[0];

            // Upsert user — if user with this email exists, log them in;
            // otherwise create a regular user account (role = 'user')
            const existing = await pool.query(
                'SELECT id, email, display_name, role, active FROM users WHERE email = $1',
                [email]
            );

            let userRow: { id: string; email: string; display_name: string; role: 'admin' | 'user' };
            if (existing.rows[0]) {
                if (!existing.rows[0].active) {
                    return reply.redirect(`${frontendUrl}/login?error=account_disabled`);
                }
                userRow = existing.rows[0];
            } else {
                // Create a new user (no password_hash needed for OAuth-only accounts → store an unusable random hash)
                const inserted = await pool.query(
                    `INSERT INTO users (email, password_hash, display_name, role, active)
           VALUES ($1, $2, $3, 'user', TRUE)
           RETURNING id, email, display_name, role`,
                    [email, 'oauth-only-no-password', displayName]
                );
                userRow = inserted.rows[0];
            }

            const token = signToken({
                sub: userRow.id,
                email: userRow.email,
                role: userRow.role,
                displayName: userRow.display_name,
            });

            return reply.redirect(`${frontendUrl}/login?token=${encodeURIComponent(token)}`);
        } catch (err) {
            app.log.error(err);
            return reply.redirect(`${frontendUrl}/login?error=google_auth_failed`);
        }
    });
}