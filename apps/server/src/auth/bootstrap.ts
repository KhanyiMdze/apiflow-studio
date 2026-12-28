import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';

export async function bootstrapAdmin() {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    const displayName = process.env.ADMIN_NAME ?? 'Administrator';

    if (!email || !password) {
        console.warn('[bootstrap] ADMIN_EMAIL or ADMIN_PASSWORD not set — skipping admin seed');
        return;
    }

    const hash = await bcrypt.hash(password, 10);

    const { rows } = await pool.query('SELECT id, role FROM users WHERE email = $1', [email]);
    if (rows[0]) {
        // Ensure this user is always admin & active (even if someone tried to alter it)
        await pool.query(
            "UPDATE users SET role = 'admin', active = TRUE, password_hash = $1, display_name = $2 WHERE email = $3",
            [hash, displayName, email]
        );
        console.log(`[bootstrap] admin ensured: ${email}`);
    } else {
        await pool.query(
            "INSERT INTO users (email, password_hash, display_name, role, active) VALUES ($1, $2, $3, 'admin', TRUE)",
            [email, hash, displayName]
        );
        console.log(`[bootstrap] admin created: ${email}`);
    }
}