export type DeploymentRow = {
    id: string;
    method: string;
    path: string;
    enabled: boolean;
    created_at: string;
    workflow_name: string;
};

export type ProjectRow = {
    id: string;
    name: string;
    description: string | null;
};

export function buildProjectOpenApi(params: {
    project: ProjectRow;
    deployments: DeploymentRow[];
    serverUrl: string;
}): Record<string, unknown> {
    const { project, deployments, serverUrl } = params;

    const paths: Record<string, Record<string, unknown>> = {};

    for (const d of deployments) {
        if (!d.enabled) continue;

        const rawPath = d.path.startsWith('/') ? d.path : `/${d.path}`;
        const method = d.method.toLowerCase();

        // Actual callable URL is /api/runtime/<method><originalPath>
        const runtimePath = `/api/runtime/${method}${rawPath}`;

        if (!paths[runtimePath]) paths[runtimePath] = {};

        const summary = `${d.method} ${rawPath} (${d.workflow_name})`;
        const needsBody = ['post', 'put', 'patch'].includes(method);

        const operation: Record<string, unknown> = {
            summary,
            description: `Live endpoint published from workflow "${d.workflow_name}" in project "${project.name}".`,
            tags: [project.name || 'APIFlow Project'],
            responses: {
                '200': {
                    description: 'Successful response',
                    content: {
                        'application/json': { schema: { type: 'object' } },
                    },
                },
                '400': { description: 'Invalid request' },
                '500': { description: 'Execution error' },
            },
        };

        if (needsBody) {
            operation.requestBody = {
                required: true,
                content: {
                    'application/json': {
                        schema: { type: 'object' },
                    },
                },
            };
        }

        paths[runtimePath][method] = operation;
    }

    return {
        openapi: '3.0.3',
        info: {
            title: `${project.name} — Live API`,
            description:
                project.description ??
                'API endpoints published from APIFlow Studio workflows.',
            version: '1.0.0',
        },
        servers: [{ url: serverUrl }],
        paths,
    };
}