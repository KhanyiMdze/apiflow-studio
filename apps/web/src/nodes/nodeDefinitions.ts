export type NodeField = {
    key: string;
    label: string;
    type: 'text' | 'number' | 'textarea' | 'select' | 'connectionSelect';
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
        type: 'HTTP_REQUEST',
        label: 'HTTP Request',
        category: 'API / HTTP',
        description: 'Call an external HTTP API',
        accent: '#f472b6',
        inputs: ['in'],
        outputs: ['out'],
        fields: [
            { key: 'method', label: 'Method', type: 'select', options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'], defaultValue: 'GET' },
            { key: 'url', label: 'URL (supports {{templates}})', type: 'text', placeholder: 'https://api.example.com/items/{{request.params.id}}', defaultValue: '' },
            { key: 'headers', label: 'Headers (JSON)', type: 'textarea', defaultValue: '{}' },
            { key: 'body', label: 'Body (JSON, for POST/PUT/PATCH)', type: 'textarea', defaultValue: '{}' },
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
    {
        type: 'POSTGRESQL',
        label: 'PostgreSQL',
        category: 'Database',
        description: 'Run parameterised SQL on a connection',
        accent: '#38bdf8',
        inputs: ['in'],
        outputs: ['out'],
        fields: [
            { key: 'connectionId', label: 'Connection', type: 'connectionSelect', defaultValue: '' },
            { key: 'query', label: 'SQL Query (parameterised)', type: 'textarea', placeholder: 'SELECT id, name FROM products', defaultValue: 'SELECT 1 AS ok' },
            { key: 'params', label: 'Params (JSON array, e.g. ["{{request.body.id}}"])', type: 'text', placeholder: '[]', defaultValue: '[]' },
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
            { key: 'mapping', label: 'Mapping JSON (use {{rows}}, {{transformed}})', type: 'textarea', defaultValue: '{"data": "{{rows}}"}' },
        ],
    },
    {
        type: 'IF_ELSE',
        label: 'IF / ELSE',
        category: 'Logic',
        description: 'Branch execution based on a condition',
        accent: '#fbbf24',
        inputs: ['in'],
        outputs: ['true', 'false'],
        fields: [
            {
                key: 'condition',
                label: 'Condition (use {{ctx}} and operators: == != > < >= <=)',
                type: 'text',
                placeholder: '{{rowCount}} > 0',
                defaultValue: '{{rowCount}} > 0',
            },
        ],
    },
];

export function getNodeDef(type: string): NodeTypeDef | undefined {
    return NODE_DEFINITIONS.find((d) => d.type === type);
}