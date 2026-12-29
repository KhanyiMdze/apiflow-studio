export type TemplateSummary = {
    id: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    requiresConnection: boolean;
    nodes: number;
    edges: number;
};

export type TemplateDefinition = {
    summary: TemplateSummary;
    build: (connectionId?: string) => {
        nodes: Array<{
            id: string;
            type: string;
            position: { x: number; y: number };
            data: {
                nodeType: string;
                label: string;
                config: Record<string, string>;
                summary?: string;
            };
        }>;
        edges: Array<{
            id: string;
            source: string;
            target: string;
            sourceHandle?: string;
            animated?: boolean;
            style?: Record<string, unknown>;
        }>;
    };
};

export const TEMPLATES: TemplateDefinition[] = [
    // ───────────────────────────────────────────────
    // 1. Weather API — pure HTTP, no setup needed
    // ───────────────────────────────────────────────
    {
        summary: {
            id: 'weather-api',
            name: 'Weather API (Johannesburg)',
            description:
                'Calls open-meteo.com for live Johannesburg weather and returns current temperature. Works with no setup — no API key needed.',
            icon: '🌤️',
            category: 'External API',
            requiresConnection: false,
            nodes: 3,
            edges: 2,
        },
        build: () => ({
            nodes: [
                {
                    id: 'http_input_1',
                    type: 'flowNode',
                    position: { x: 80, y: 200 },
                    data: {
                        nodeType: 'HTTP_INPUT',
                        label: 'HTTP Input',
                        config: { method: 'GET', path: '/api/weather' },
                        summary: '/api/weather',
                    },
                },
                {
                    id: 'http_request_1',
                    type: 'flowNode',
                    position: { x: 380, y: 200 },
                    data: {
                        nodeType: 'HTTP_REQUEST',
                        label: 'HTTP Request',
                        config: {
                            method: 'GET',
                            url: 'https://api.open-meteo.com/v1/forecast?latitude=-26.2041&longitude=28.0473&current=temperature_2m,weather_code',
                            headers: '{}',
                            body: '{}',
                        },
                        summary: 'open-meteo.com',
                    },
                },
                {
                    id: 'http_response_1',
                    type: 'flowNode',
                    position: { x: 700, y: 200 },
                    data: {
                        nodeType: 'HTTP_RESPONSE',
                        label: 'HTTP Response',
                        config: {
                            status: '200',
                            body: '{"city":"Johannesburg","temperature": "{{httpResponse.body.current.temperature_2m}}","units": "{{httpResponse.body.current_units.temperature_2m}}"}',
                        },
                        summary: '{"city":"Johannesburg",...}',
                    },
                },
            ],
            edges: [
                {
                    id: 'e1',
                    source: 'http_input_1',
                    target: 'http_request_1',
                    animated: true,
                    style: { stroke: '#22d3ee', strokeWidth: 2 },
                },
                {
                    id: 'e2',
                    source: 'http_request_1',
                    target: 'http_response_1',
                    animated: true,
                    style: { stroke: '#22d3ee', strokeWidth: 2 },
                },
            ],
        }),
    },

    // ───────────────────────────────────────────────
    // 2. Weather + Decision — HTTP + IF/ELSE branching
    // ───────────────────────────────────────────────
    {
        summary: {
            id: 'weather-decision',
            name: 'Weather Decision API',
            description:
                'Calls open-meteo.com, branches on temperature with IF / ELSE, and returns tailored advice — hot vs cool clothing recommendation.',
            icon: '🧥',
            category: 'External API + Logic',
            requiresConnection: false,
            nodes: 5,
            edges: 4,
        },
        build: () => ({
            nodes: [
                {
                    id: 'http_input_1',
                    type: 'flowNode',
                    position: { x: 60, y: 240 },
                    data: {
                        nodeType: 'HTTP_INPUT',
                        label: 'HTTP Input',
                        config: { method: 'GET', path: '/api/weather-advice' },
                        summary: '/api/weather-advice',
                    },
                },
                {
                    id: 'http_request_1',
                    type: 'flowNode',
                    position: { x: 320, y: 240 },
                    data: {
                        nodeType: 'HTTP_REQUEST',
                        label: 'HTTP Request',
                        config: {
                            method: 'GET',
                            url: 'https://api.open-meteo.com/v1/forecast?latitude=-26.2041&longitude=28.0473&current=temperature_2m',
                            headers: '{}',
                            body: '{}',
                        },
                        summary: 'open-meteo.com',
                    },
                },
                {
                    id: 'if_else_1',
                    type: 'flowNode',
                    position: { x: 620, y: 240 },
                    data: {
                        nodeType: 'IF_ELSE',
                        label: 'IF / ELSE',
                        config: {
                            condition: '{{httpResponse.body.current.temperature_2m}} > 25',
                        },
                        summary: 'temp > 25',
                    },
                },
                {
                    id: 'http_response_hot',
                    type: 'flowNode',
                    position: { x: 940, y: 140 },
                    data: {
                        nodeType: 'HTTP_RESPONSE',
                        label: 'HTTP Response (hot)',
                        config: {
                            status: '200',
                            body: '{"temperature": "{{httpResponse.body.current.temperature_2m}}","advice":"It is hot — wear light clothes and stay hydrated"}',
                        },
                        summary: 'hot advice',
                    },
                },
                {
                    id: 'http_response_cool',
                    type: 'flowNode',
                    position: { x: 940, y: 340 },
                    data: {
                        nodeType: 'HTTP_RESPONSE',
                        label: 'HTTP Response (cool)',
                        config: {
                            status: '200',
                            body: '{"temperature": "{{httpResponse.body.current.temperature_2m}}","advice":"It is cool — bring a jacket"}',
                        },
                        summary: 'cool advice',
                    },
                },
            ],
            edges: [
                {
                    id: 'e1',
                    source: 'http_input_1',
                    target: 'http_request_1',
                    animated: true,
                    style: { stroke: '#22d3ee', strokeWidth: 2 },
                },
                {
                    id: 'e2',
                    source: 'http_request_1',
                    target: 'if_else_1',
                    animated: true,
                    style: { stroke: '#22d3ee', strokeWidth: 2 },
                },
                {
                    id: 'e3',
                    source: 'if_else_1',
                    target: 'http_response_hot',
                    sourceHandle: 'true',
                    animated: true,
                    style: { stroke: '#10b981', strokeWidth: 2 },
                },
                {
                    id: 'e4',
                    source: 'if_else_1',
                    target: 'http_response_cool',
                    sourceHandle: 'false',
                    animated: true,
                    style: { stroke: '#ef4444', strokeWidth: 2 },
                },
            ],
        }),
    },

    // ───────────────────────────────────────────────
    // 3. Product Catalog — needs a PostgreSQL connection
    // ───────────────────────────────────────────────
    {
        summary: {
            id: 'product-catalog',
            name: 'Product Catalog (PostgreSQL)',
            description:
                'Reads products from your PostgreSQL connection, shapes them with Transform, and returns a paginated JSON response. Requires a connection.',
            icon: '🛒',
            category: 'Database CRUD',
            requiresConnection: true,
            nodes: 4,
            edges: 3,
        },
        build: (connectionId?: string) => ({
            nodes: [
                {
                    id: 'http_input_1',
                    type: 'flowNode',
                    position: { x: 60, y: 200 },
                    data: {
                        nodeType: 'HTTP_INPUT',
                        label: 'HTTP Input',
                        config: { method: 'GET', path: '/api/products' },
                        summary: '/api/products',
                    },
                },
                {
                    id: 'postgresql_1',
                    type: 'flowNode',
                    position: { x: 340, y: 200 },
                    data: {
                        nodeType: 'POSTGRESQL',
                        label: 'PostgreSQL',
                        config: {
                            connectionId: connectionId ?? '',
                            query: 'SELECT id, name, category, price, stock FROM products ORDER BY name',
                            params: '[]',
                        },
                        summary: 'SELECT * FROM products',
                    },
                },
                {
                    id: 'transform_1',
                    type: 'flowNode',
                    position: { x: 640, y: 200 },
                    data: {
                        nodeType: 'TRANSFORM',
                        label: 'Transform',
                        config: {
                            mapping: '{"count": "{{rowCount}}", "products": "{{rows}}"}',
                        },
                        summary: '{"count":"{{rowCount}}",...}',
                    },
                },
                {
                    id: 'http_response_1',
                    type: 'flowNode',
                    position: { x: 900, y: 200 },
                    data: {
                        nodeType: 'HTTP_RESPONSE',
                        label: 'HTTP Response',
                        config: {
                            status: '200',
                            body: '{"catalog": "{{transformed}}"}',
                        },
                        summary: '{"catalog":...}',
                    },
                },
            ],
            edges: [
                { id: 'e1', source: 'http_input_1', target: 'postgresql_1', animated: true, style: { stroke: '#22d3ee', strokeWidth: 2 } },
                { id: 'e2', source: 'postgresql_1', target: 'transform_1', animated: true, style: { stroke: '#22d3ee', strokeWidth: 2 } },
                { id: 'e3', source: 'transform_1', target: 'http_response_1', animated: true, style: { stroke: '#22d3ee', strokeWidth: 2 } },
            ],
        }),
    },
];

export function getTemplate(id: string): TemplateDefinition | undefined {
    return TEMPLATES.find((t) => t.summary.id === id);
}