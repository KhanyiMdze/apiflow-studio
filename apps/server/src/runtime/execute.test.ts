import { describe, it, expect } from 'vitest';
import { executeWorkflow } from './execute.js';
import type { WorkflowDefinition } from './validate.js';

// Minimal request object
const baseRequest = {
    method: 'GET',
    path: '/api/test',
    params: {},
    headers: {},
    body: {},
    query: {},
};

describe('executeWorkflow — HTTP Input → Transform → Response', () => {
    it('passes request.body through templates into Transform and Response', async () => {
        const wf: WorkflowDefinition = {
            nodes: [
                {
                    id: 'in1',
                    type: 'flowNode',
                    position: { x: 0, y: 0 },
                    data: { nodeType: 'HTTP_INPUT', config: { method: 'POST', path: '/api/echo' } },
                },
                {
                    id: 't1',
                    type: 'flowNode',
                    position: { x: 200, y: 0 },
                    data: {
                        nodeType: 'TRANSFORM',
                        config: { mapping: '{"hello":"{{request.body.name}}","count":42}' },
                    },
                },
                {
                    id: 'out1',
                    type: 'flowNode',
                    position: { x: 400, y: 0 },
                    data: {
                        nodeType: 'HTTP_RESPONSE',
                        config: { status: '200', body: '{"data":"{{transformed}}"}' },
                    },
                },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 't1' },
                { id: 'e2', source: 't1', target: 'out1' },
            ],
        };

        const result = await executeWorkflow(wf, {
            ...baseRequest,
            body: { name: 'Khanyi' },
        });

        expect(result.status).toBe(200);
        expect(result.body).toEqual({ data: { hello: 'Khanyi', count: 42 } });
        expect(result.trace.length).toBeGreaterThan(0);
    });

    it('returns 500 when HTTP_INPUT is missing', async () => {
        const wf: WorkflowDefinition = { nodes: [], edges: [] };
        const result = await executeWorkflow(wf, baseRequest);
        expect(result.status).toBe(500);
        expect(JSON.stringify(result.body)).toContain('no_http_input');
    });

    it('follows IF/ELSE true branch when condition is true', async () => {
        const wf: WorkflowDefinition = {
            nodes: [
                {
                    id: 'in1', type: 'flowNode', position: { x: 0, y: 0 },
                    data: { nodeType: 'HTTP_INPUT', config: { method: 'POST', path: '/api/check' } },
                },
                {
                    id: 't1', type: 'flowNode', position: { x: 200, y: 0 },
                    data: {
                        nodeType: 'TRANSFORM',
                        config: { mapping: '{"value":"{{request.body.value}}"}' },
                    },
                },
                {
                    id: 'if1', type: 'flowNode', position: { x: 400, y: 0 },
                    data: { nodeType: 'IF_ELSE', config: { condition: '{{transformed.value}} > 10' } },
                },
                {
                    id: 'hot', type: 'flowNode', position: { x: 600, y: -100 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{"branch":"high"}' } },
                },
                {
                    id: 'cold', type: 'flowNode', position: { x: 600, y: 100 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{"branch":"low"}' } },
                },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 't1' },
                { id: 'e2', source: 't1', target: 'if1' },
                { id: 'e3', source: 'if1', target: 'hot', sourceHandle: 'true' },
                { id: 'e4', source: 'if1', target: 'cold', sourceHandle: 'false' },
            ],
        };

        const result = await executeWorkflow(wf, {
            ...baseRequest,
            body: { value: 99 },
        });

        expect(result.status).toBe(200);
        expect(result.body).toEqual({ branch: 'high' });
        expect(result.trace.some((t) => t.includes('IF_ELSE → branch=true'))).toBe(true);
    });

    it('follows IF/ELSE false branch when condition is false', async () => {
        const wf: WorkflowDefinition = {
            nodes: [
                {
                    id: 'in1', type: 'flowNode', position: { x: 0, y: 0 },
                    data: { nodeType: 'HTTP_INPUT', config: { method: 'POST', path: '/api/check' } },
                },
                {
                    id: 't1', type: 'flowNode', position: { x: 200, y: 0 },
                    data: {
                        nodeType: 'TRANSFORM',
                        config: { mapping: '{"value":"{{request.body.value}}"}' },
                    },
                },
                {
                    id: 'if1', type: 'flowNode', position: { x: 400, y: 0 },
                    data: { nodeType: 'IF_ELSE', config: { condition: '{{transformed.value}} > 10' } },
                },
                {
                    id: 'hot', type: 'flowNode', position: { x: 600, y: -100 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{"branch":"high"}' } },
                },
                {
                    id: 'cold', type: 'flowNode', position: { x: 600, y: 100 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{"branch":"low"}' } },
                },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 't1' },
                { id: 'e2', source: 't1', target: 'if1' },
                { id: 'e3', source: 'if1', target: 'hot', sourceHandle: 'true' },
                { id: 'e4', source: 'if1', target: 'cold', sourceHandle: 'false' },
            ],
        };

        const result = await executeWorkflow(wf, {
            ...baseRequest,
            body: { value: 3 },
        });

        expect(result.status).toBe(200);
        expect(result.body).toEqual({ branch: 'low' });
        expect(result.trace.some((t) => t.includes('IF_ELSE → branch=false'))).toBe(true);
    });

    it('returns 400 on invalid Transform JSON', async () => {
        const wf: WorkflowDefinition = {
            nodes: [
                {
                    id: 'in1', type: 'flowNode', position: { x: 0, y: 0 },
                    data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } },
                },
                {
                    id: 't1', type: 'flowNode', position: { x: 200, y: 0 },
                    data: { nodeType: 'TRANSFORM', config: { mapping: '{not valid json' } },
                },
                {
                    id: 'out1', type: 'flowNode', position: { x: 400, y: 0 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } },
                },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 't1' },
                { id: 'e2', source: 't1', target: 'out1' },
            ],
        };

        const result = await executeWorkflow(wf, baseRequest);
        expect(result.status).toBe(400);
        expect(JSON.stringify(result.body)).toContain('transform_invalid_json');
    });

    it('reports error when IF/ELSE branch has no outgoing edge', async () => {
        const wf: WorkflowDefinition = {
            nodes: [
                {
                    id: 'in1', type: 'flowNode', position: { x: 0, y: 0 },
                    data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } },
                },
                {
                    id: 'if1', type: 'flowNode', position: { x: 200, y: 0 },
                    data: { nodeType: 'IF_ELSE', config: { condition: '{{request.body.x}} > 0' } },
                },
                {
                    id: 'out1', type: 'flowNode', position: { x: 400, y: 0 },
                    data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } },
                },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 'if1' },
                { id: 'e2', source: 'if1', target: 'out1', sourceHandle: 'true' },
                // no false edge
            ],
        };

        const result = await executeWorkflow(wf, { ...baseRequest, body: { x: -1 } });
        expect(result.status).toBe(500);
        expect(JSON.stringify(result.body)).toContain('no outgoing edge');
    });
});