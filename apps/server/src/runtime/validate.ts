export type WorkflowNode = {
    id: string;
    type: string;
    position: { x: number; y: number };
    data: {
        nodeType: string;
        config?: Record<string, string>;
    };
};

export type WorkflowEdge = {
    id: string;
    source: string;
    target: string;
    sourceHandle?: string | null;
};

export type WorkflowDefinition = {
    nodes: WorkflowNode[];
    edges: WorkflowEdge[];
};

export type ValidationError = { nodeId?: string; message: string };

export function validateWorkflow(def: WorkflowDefinition): ValidationError[] {
    const errors: ValidationError[] = [];
    const nodes = def.nodes ?? [];
    const edges = def.edges ?? [];

    if (!nodes.length) {
        errors.push({ message: 'Workflow has no nodes.' });
        return errors;
    }

    const inputs = nodes.filter((n) => n.data.nodeType === 'HTTP_INPUT');
    const responses = nodes.filter((n) => n.data.nodeType === 'HTTP_RESPONSE');

    if (inputs.length !== 1) {
        errors.push({ message: 'Workflow must have exactly one HTTP Input node.' });
    }
    if (responses.length < 1) {
        errors.push({ message: 'Workflow must have at least one HTTP Response node.' });
    }

    const outgoing = new Map<string, string[]>();
    for (const e of edges) {
        if (!outgoing.has(e.source)) outgoing.set(e.source, []);
        outgoing.get(e.source)!.push(e.target);
    }

    for (const n of nodes) {
        const t = n.data.nodeType;
        const c = n.data.config ?? {};
        if (t === 'HTTP_INPUT') {
            if (!c.method) errors.push({ nodeId: n.id, message: 'HTTP Input missing method.' });
            if (!c.path) errors.push({ nodeId: n.id, message: 'HTTP Input missing path.' });
        }
        if (t === 'HTTP_REQUEST') {
            if (!c.url?.trim()) {
                errors.push({ nodeId: n.id, message: 'HTTP Request node missing URL.' });
            }
        }
        if (t === 'POSTGRESQL') {
            if (!c.query?.trim()) errors.push({ nodeId: n.id, message: 'PostgreSQL node missing SQL query.' });
            if (!c.connectionId?.trim()) {
                errors.push({ nodeId: n.id, message: 'PostgreSQL node missing connection.' });
            }
        }
        if (t === 'IF_ELSE') {
            if (!c.condition?.trim()) {
                errors.push({ nodeId: n.id, message: 'IF / ELSE node missing condition.' });
            }
        }
        if (t === 'HTTP_RESPONSE') {
            if (!c.status) errors.push({ nodeId: n.id, message: 'HTTP Response missing status.' });
        }
    }

    // Reachability from HTTP_INPUT
    if (inputs.length === 1) {
        const seen = new Set<string>();
        const stack: string[] = [inputs[0].id];
        while (stack.length) {
            const cur = stack.pop()!;
            if (seen.has(cur)) continue;
            seen.add(cur);
            for (const next of outgoing.get(cur) ?? []) stack.push(next);
        }
        for (const r of responses) {
            if (!seen.has(r.id)) {
                errors.push({ nodeId: r.id, message: 'HTTP Response is unreachable from HTTP Input.' });
            }
        }
    }

    return errors;
}