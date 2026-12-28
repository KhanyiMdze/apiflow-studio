export type NodeField = {
    key: string;
    label: string;
    type: 'text' | 'number' | 'textarea' | 'select';
    placeholder?: string;
    options?: string[];
    defaultValue: string;
};

export type NodeTypeDef = {
    type: string;
    label: string;
    category: 'API / HTTP' | 'Database' | 'Data' | 'Logic';
    description: string;
    accent: string;
    inputs: string[];
    outputs: string[];
    fields: NodeField[];
};

export const NODE_DEFINITIONS: NodeTypeDef[] = [
    {
        type: 'HTTP_INPUT',
        label: 'HTTP Input',
        category: 'API / HTTP',
        description: 'Receive an incoming HTTP request',
        accent: '#22d3ee',
        inputs: [],
        outputs: ['out'],
        fields: [
            { key: 'method', label: 'HTTP Method', type: 'select', options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], defaultValue: 'GET' },
            { key: 'path', label: 'Route Path', type: 'text', placeholder: '/api/employees', defaultValue: '/api/employees' },
        ],
    },
    {
        type: 'POSTGRESQL',
        label: 'PostgreSQL',
        category: 'Database',
        description: 'Run parameterised SQL query',
        accent: '#38bdf8',
        inputs: ['in'],
        outputs: ['out'],
        fields: [
            { key: 'query', label: 'SQL Query (parameterised)', type: 'textarea', placeholder: 'SELECT id, name FROM employees WHERE id = $1', defaultValue: 'SELECT 1 AS ok' },
            { key: 'params', label: 'Params (JSON array, e.g. ["{{input.id}}"])', type: 'text', placeholder: '[]', defaultValue: '[]' },
        ],
    },
    {
        type: 'TRANSFORM',
        label: 'Transform',
        category: 'Data',
        description: 'Reshape JSON data with mapping',
        accent: '#a78bfa',
        inputs: ['in'],
        outputs: ['out'],
        fields: [
            { key: 'mapping', label: 'Mapping JSON (use {{rows}})', type: 'textarea', defaultValue: '{"data": "{{rows}}"}' },
        ],
    },
    {
        type: 'HTTP_RESPONSE',
        label: 'HTTP Response',
        category: 'API / HTTP',
        description: 'Return HTTP status, headers and body',
        accent: '#2dd4bf',
        inputs: ['in'],
        outputs: [],
        fields: [
            { key: 'status', label: 'Status Code', type: 'number', defaultValue: '200' },
            { key: 'body', label: 'Response Body (JSON / {{expr}})', type: 'textarea', defaultValue: '{"message": "ok"}' },
        ],
    },
];

export function getNodeDef(type: string): NodeTypeDef | undefined {
    return NODE_DEFINITIONS.find((d) => d.type === type);
}