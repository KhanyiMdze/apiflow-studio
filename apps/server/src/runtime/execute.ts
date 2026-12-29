import { Pool } from 'pg';
import { pool } from '../db/pool.js';
import { decryptSecret } from '../secrets/crypto.js';
import type { WorkflowDefinition, WorkflowNode } from './validate.js';

export type ExecutionResult = {
    status: number;
    headers: Record<string, string>;
    body: unknown;
    trace: string[];
};

const MAX_STEPS = 50;
const HTTP_TIMEOUT_MS = 10000;

const TEMPLATE_RE = /\{\{\s*([\w.]+)\s*}}/g;

function replaceTemplate(str: string, ctx: Record<string, unknown>): string {
    return str.replace(TEMPLATE_RE, (_match: string, path: string) => {
        const parts = path.split('.');
        let cur: unknown = ctx;
        for (const p of parts) {
            if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
                cur = (cur as Record<string, unknown>)[p];
            } else {
                return '';
            }
        }
        return typeof cur === 'string' ? cur : JSON.stringify(cur);
    });
}

function deepTemplate(value: unknown, ctx: Record<string, unknown>): unknown {
    if (typeof value === 'string') {
        const exactMatch = value.match(/^\{\{\s*([\w.]+)\s*}}$/);
        if (exactMatch) {
            const parts = exactMatch[1].split('.');
            let cur: unknown = ctx;
            for (const p of parts) {
                if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
                    cur = (cur as Record<string, unknown>)[p];
                } else {
                    return '';
                }
            }
            return cur;
        }
        return replaceTemplate(value, ctx);
    }
    if (Array.isArray(value)) return value.map((v) => deepTemplate(v, ctx));
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            out[k] = deepTemplate(v, ctx);
        }
        return out;
    }
    return value;
}

// ---------- Safe expression evaluator for IF / ELSE ----------

type EvalResult = { ok: true; value: boolean } | { ok: false; error: string };

type Operand = { kind: 'number' | 'string' | 'boolean'; value: unknown };

function resolveOperand(raw: string, ctx: Record<string, unknown>): Operand {
    const substituted = replaceTemplate(raw, ctx).trim();

    if (/^-?\d+(\.\d+)?$/.test(substituted)) {
        return { kind: 'number', value: Number(substituted) };
    }
    if (
        (substituted.startsWith('"') && substituted.endsWith('"')) ||
        (substituted.startsWith("'") && substituted.endsWith("'"))
    ) {
        return { kind: 'string', value: substituted.slice(1, -1) };
    }
    if (substituted === 'true') return { kind: 'boolean', value: true };
    if (substituted === 'false') return { kind: 'boolean', value: false };

    return { kind: 'string', value: substituted };
}

function evaluateCondition(condition: string, ctx: Record<string, unknown>): EvalResult {
    const trimmed = condition.trim();
    if (!trimmed) return { ok: false, error: 'Empty condition' };

    const opMatch = trimmed.match(/(>=|<=|==|!=|>|<)/);
    if (!opMatch) return { ok: false, error: 'No valid operator found in condition' };

    const op: string = opMatch[1];
    const idx: number = opMatch.index ?? -1;
    if (idx <= 0) return { ok: false, error: 'Missing left-hand operand' };

    const leftRaw = trimmed.slice(0, idx).trim();
    const rightRaw = trimmed.slice(idx + op.length).trim();
    if (!leftRaw || !rightRaw) return { ok: false, error: 'Both sides of condition must be non-empty' };

    const left: Operand = resolveOperand(leftRaw, ctx);
    const right: Operand = resolveOperand(rightRaw, ctx);

    if (op === '==' || op === '!=') {
        let equal: boolean;
        if (left.kind === right.kind) {
            equal = left.value === right.value;
        } else {
            equal = String(left.value) === String(right.value);
        }
        return { ok: true, value: op === '==' ? equal : !equal };
    }

    if (left.kind !== 'number' || right.kind !== 'number') {
        return {
            ok: false,
            error: `Operator "${op}" requires numbers on both sides (got ${left.kind} and ${right.kind})`,
        };
    }
    const l = left.value as number;
    const r = right.value as number;
    switch (op) {
        case '>':
            return { ok: true, value: l > r };
        case '<':
            return { ok: true, value: l < r };
        case '>=':
            return { ok: true, value: l >= r };
        case '<=':
            return { ok: true, value: l <= r };
        default:
            return { ok: false, error: `Unsupported operator ${op}` };
    }
}

// ---------- Outgoing edge map type ----------

type OutEdge = { target: string; sourceHandle?: string };

export async function executeWorkflow(
    def: WorkflowDefinition,
    request: {
        method: string;
        path: string;
        params: Record<string, unknown>;
        headers: Record<string, string>;
        body: unknown;
        query: Record<string, unknown>;
    }
): Promise<ExecutionResult> {
    const trace: string[] = [];

    const outgoing = new Map<string, OutEdge[]>();
    for (const e of def.edges ?? []) {
        if (!outgoing.has(e.source)) outgoing.set(e.source, []);
        const handle: string | undefined = e.sourceHandle ?? undefined;
        outgoing.get(e.source)!.push({ target: e.target, sourceHandle: handle });
    }

    const nodeById = new Map<string, WorkflowNode>();
    for (const n of def.nodes ?? []) nodeById.set(n.id, n);

    const start = def.nodes.find((n) => n.data.nodeType === 'HTTP_INPUT');
    if (!start) {
        return {
            status: 500,
            headers: { 'content-type': 'application/json' },
            body: { error: 'no_http_input' },
            trace,
        };
    }

    const ctx: Record<string, unknown> = {
        request: {
            method: request.method,
            path: request.path,
            params: request.params,
            query: request.query,
            headers: request.headers,
            body: request.body,
        },
    };

    let current: string | undefined = start.id;
    let steps = 0;

    while (current !== undefined && steps < MAX_STEPS) {
        steps++;
        const node = nodeById.get(current);
        if (!node) break;

        const nodeType = node.data.nodeType;
        const config = node.data.config ?? {};
        trace.push(`${nodeType}(${node.id})`);

        if (nodeType === 'HTTP_INPUT') {
            // request already in ctx
        } else if (nodeType === 'HTTP_REQUEST') {
            const method = (config.method ?? 'GET').toUpperCase();
            const urlRaw = config.url ?? '';
            if (!urlRaw.trim()) {
                trace.push('ERROR: HTTP Request missing URL');
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: 'HTTP Request missing URL', trace },
                    trace,
                };
            }

            const url = replaceTemplate(urlRaw, ctx);

            const headersObj: Record<string, string> = {};
            if (config.headers?.trim()) {
                try {
                    const cleaned = config.headers.replace(/\r?\n/g, ' ');
                    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
                    const substituted = deepTemplate(parsed, ctx) as Record<string, unknown>;
                    for (const [k, v] of Object.entries(substituted)) {
                        headersObj[k] = typeof v === 'string' ? v : JSON.stringify(v);
                    }
                } catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    trace.push(`ERROR: Invalid headers JSON — ${msg}`);
                    return {
                        status: 500,
                        headers: { 'content-type': 'application/json' },
                        body: { error: 'execution_failed', message: `Invalid headers JSON: ${msg}`, trace },
                        trace,
                    };
                }
            }

            let bodyArg: string | undefined;
            if (['POST', 'PUT', 'PATCH'].includes(method) && config.body?.trim()) {
                try {
                    const cleaned = config.body.replace(/\r?\n/g, ' ');
                    const parsed = JSON.parse(cleaned) as unknown;
                    const substituted = deepTemplate(parsed, ctx);
                    bodyArg = JSON.stringify(substituted);
                    if (!headersObj['Content-Type'] && !headersObj['content-type']) {
                        headersObj['Content-Type'] = 'application/json';
                    }
                } catch (err) {
                    const msg = err instanceof Error ? err.message : String(err);
                    trace.push(`ERROR: Invalid body JSON — ${msg}`);
                    return {
                        status: 500,
                        headers: { 'content-type': 'application/json' },
                        body: { error: 'execution_failed', message: `Invalid body JSON: ${msg}`, trace },
                        trace,
                    };
                }
            }

            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), HTTP_TIMEOUT_MS);

            try {
                const fetchRes = await fetch(url, {
                    method,
                    headers: headersObj,
                    body: bodyArg,
                    signal: controller.signal,
                });

                const text = await fetchRes.text();
                let parsedBody: unknown = text;
                try {
                    parsedBody = JSON.parse(text);
                } catch {
                    // keep as text
                }

                ctx.httpResponse = {
                    status: fetchRes.status,
                    ok: fetchRes.ok,
                    headers: Object.fromEntries(fetchRes.headers.entries()),
                    body: parsedBody,
                };

                trace.push(`HTTP_REQUEST → ${method} ${url} → ${fetchRes.status}`);
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                trace.push(`ERROR: HTTP request failed — ${msg}`);
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: {
                        error: 'execution_failed',
                        message: `HTTP Request to ${url} failed: ${msg}`,
                        trace,
                    },
                    trace,
                };
            } finally {
                clearTimeout(timeout);
            }
        } else if (nodeType === 'POSTGRESQL') {
            const sql = config.query ?? '';
            if (!sql.trim()) {
                trace.push('ERROR: empty SQL query');
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: 'Empty SQL query', trace },
                    trace,
                };
            }

            const connectionId = config.connectionId ?? '';
            if (!connectionId) {
                trace.push('ERROR: no connection selected');
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: 'PostgreSQL node missing connectionId', trace },
                    trace,
                };
            }

            let externalPool: Pool | null = null;
            try {
                const { rows: connRows } = await pool.query(
                    `SELECT host, port, database_name, username, encrypted_password
                     FROM connections WHERE id = $1`,
                    [connectionId]
                );
                const conn = connRows[0];
                if (!conn) {
                    trace.push('ERROR: connection not found');
                    return {
                        status: 500,
                        headers: { 'content-type': 'application/json' },
                        body: { error: 'execution_failed', message: 'Connection not found', trace },
                        trace,
                    };
                }

                const sslRequired =
                    typeof conn.host === 'string' &&
                    (conn.host.includes('neon.tech') ||
                        conn.host.includes('rds.amazonaws.com') ||
                        conn.host.includes('supabase.co'));

                externalPool = new Pool({
                    host: conn.host,
                    port: conn.port,
                    database: conn.database_name,
                    user: conn.username,
                    password: decryptSecret(conn.encrypted_password),
                    connectionTimeoutMillis: 5000,
                    ...(sslRequired ? { ssl: { rejectUnauthorized: false } } : {}),
                });

                let params: unknown[] = [];
                if (config.params?.trim()) {
                    const substituted = replaceTemplate(config.params, ctx);
                    const parsed: unknown = JSON.parse(substituted);
                    if (Array.isArray(parsed)) params = parsed;
                }

                const result = await externalPool.query(sql, params);
                ctx.rows = result.rows;
                ctx.rowCount = result.rowCount;
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                trace.push(`ERROR: ${msg}`);
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: { error: 'execution_failed', message: msg, trace },
                    trace,
                };
            } finally {
                if (externalPool) await externalPool.end().catch(() => undefined);
            }
        } else if (nodeType === 'TRANSFORM') {
            try {
                const mappingRaw = (config.mapping ?? '{}').replace(/\r?\n/g, ' ');
                const mappingJson = JSON.parse(mappingRaw);
                ctx.transformed = deepTemplate(mappingJson, ctx);
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                trace.push(`ERROR: ${msg}`);
                return {
                    status: 400,
                    headers: { 'content-type': 'application/json' },
                    body: {
                        error: 'transform_invalid_json',
                        message: `Transform node has invalid JSON: ${msg}`,
                        hint: 'Mapping should be valid JSON like {"count": "{{rowCount}}", "products": "{{rows}}"}',
                        received: config.mapping,
                        trace,
                    },
                    trace,
                };
            }
        } else if (nodeType === 'IF_ELSE') {
            const condition = config.condition ?? '';
            const evaluated = evaluateCondition(condition, ctx);

            if (!evaluated.ok) {
                trace.push(`ERROR: IF_ELSE condition invalid — ${evaluated.error}`);
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: {
                        error: 'execution_failed',
                        message: `IF / ELSE condition invalid: ${evaluated.error}`,
                        hint: 'Use format like {{rowCount}} > 0 or {{httpResponse.body.temp}} > 25',
                        received: condition,
                        trace,
                    },
                    trace,
                };
            }

            const branch: string = evaluated.value ? 'true' : 'false';
            trace.push(`IF_ELSE → branch=${branch}`);

            const edgesOut: OutEdge[] = outgoing.get(current) ?? [];
            const matchingEdge: OutEdge | undefined = edgesOut.find(
                (edge: OutEdge) => edge.sourceHandle === branch
            );

            if (!matchingEdge) {
                trace.push(`ERROR: no edge connected for branch "${branch}"`);
                return {
                    status: 500,
                    headers: { 'content-type': 'application/json' },
                    body: {
                        error: 'execution_failed',
                        message: `IF / ELSE has no outgoing edge for "${branch}" branch`,
                        trace,
                    },
                    trace,
                };
            }

            current = matchingEdge.target;
            continue;
        } else if (nodeType === 'HTTP_RESPONSE') {
            const status = Number(config.status ?? 200);
            let body: unknown = config.body ?? '{}';
            if (typeof body === 'string') {
                const cleaned = body.replace(/\r?\n/g, ' ');
                try {
                    const parsed = JSON.parse(cleaned);
                    body = deepTemplate(parsed, ctx);
                } catch {
                    body = replaceTemplate(cleaned, ctx);
                }
            } else {
                body = deepTemplate(body, ctx);
            }
            return {
                status: Number.isFinite(status) ? status : 200,
                headers: { 'content-type': 'application/json' },
                body,
                trace,
            };
        }

        current = outgoing.get(current)?.[0]?.target;
    }

    return {
        status: 500,
        headers: { 'content-type': 'application/json' },
        body: { error: 'no_response_reached', trace },
        trace,
    };
}