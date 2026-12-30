import { describe, it, expect } from 'vitest';
import { validateWorkflow, type WorkflowDefinition } from './validate.js';

function makeWorkflow(overrides: Partial<WorkflowDefinition> = {}): WorkflowDefinition {
    return {
        nodes: [
            { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/api/test' } } },
            { id: 'out1', type: 'flowNode', position: { x: 300, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
        ],
        edges: [{ id: 'e1', source: 'in1', target: 'out1' }],
        ...overrides,
    };
}

describe('validateWorkflow', () => {
    it('accepts a minimal valid workflow', () => {
        const errors = validateWorkflow(makeWorkflow());
        expect(errors).toEqual([]);
    });

    it('rejects an empty workflow', () => {
        const errors = validateWorkflow({ nodes: [], edges: [] });
        expect(errors.some((e) => e.message.includes('no nodes'))).toBe(true);
    });

    it('requires exactly one HTTP Input (no input present)', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 't1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'TRANSFORM', config: { mapping: '{}' } } },
                { id: 'out1', type: 'flowNode', position: { x: 300, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [{ id: 'e1', source: 't1', target: 'out1' }],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.message.includes('exactly one HTTP Input'))).toBe(true);
    });

    it('requires exactly one HTTP Input (multiple inputs present)', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/a' } } },
                { id: 'in2', type: 'flowNode', position: { x: 0, y: 100 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/b' } } },
                { id: 'out1', type: 'flowNode', position: { x: 300, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [{ id: 'e1', source: 'in1', target: 'out1' }],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.message.includes('exactly one HTTP Input'))).toBe(true);
    });

    it('requires at least one HTTP Response', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } } },
            ],
            edges: [],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.message.includes('at least one HTTP Response'))).toBe(true);
    });

    it('flags unreachable HTTP Response', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } } },
                { id: 'out1', type: 'flowNode', position: { x: 300, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
                { id: 'out2', type: 'flowNode', position: { x: 500, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [{ id: 'e1', source: 'in1', target: 'out1' }],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.nodeId === 'out2' && e.message.includes('unreachable'))).toBe(true);
    });

    it('flags HTTP Request missing URL', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } } },
                { id: 'req1', type: 'flowNode', position: { x: 200, y: 0 }, data: { nodeType: 'HTTP_REQUEST', config: { method: 'GET', url: '', headers: '{}', body: '{}' } } },
                { id: 'out1', type: 'flowNode', position: { x: 400, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 'req1' },
                { id: 'e2', source: 'req1', target: 'out1' },
            ],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.nodeId === 'req1' && e.message.includes('missing URL'))).toBe(true);
    });

    it('flags IF / ELSE missing condition', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } } },
                { id: 'if1', type: 'flowNode', position: { x: 200, y: 0 }, data: { nodeType: 'IF_ELSE', config: { condition: '' } } },
                { id: 'out1', type: 'flowNode', position: { x: 400, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 'if1' },
                { id: 'e2', source: 'if1', target: 'out1', sourceHandle: 'true' },
            ],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.nodeId === 'if1' && e.message.includes('missing condition'))).toBe(true);
    });

    it('flags PostgreSQL missing connectionId', () => {
        const wf = makeWorkflow({
            nodes: [
                { id: 'in1', type: 'flowNode', position: { x: 0, y: 0 }, data: { nodeType: 'HTTP_INPUT', config: { method: 'GET', path: '/x' } } },
                { id: 'pg1', type: 'flowNode', position: { x: 200, y: 0 }, data: { nodeType: 'POSTGRESQL', config: { connectionId: '', query: 'SELECT 1' } } },
                { id: 'out1', type: 'flowNode', position: { x: 400, y: 0 }, data: { nodeType: 'HTTP_RESPONSE', config: { status: '200', body: '{}' } } },
            ],
            edges: [
                { id: 'e1', source: 'in1', target: 'pg1' },
                { id: 'e2', source: 'pg1', target: 'out1' },
            ],
        });
        const errors = validateWorkflow(wf);
        expect(errors.some((e) => e.nodeId === 'pg1' && e.message.includes('missing connection'))).toBe(true);
    });
});