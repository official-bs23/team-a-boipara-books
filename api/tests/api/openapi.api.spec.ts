import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createOpenApiDocument } from '../../src/openapi/openapi';
import { OPENAPI_FILE, openApiYaml } from '../../src/openapi/openapi-yaml';
import { createTestApp, TestApp } from '../support/test-app';

interface Operation {
  security?: unknown[];
  requestBody?: { content: Record<string, { examples?: object; example?: unknown }> };
  responses: Record<string, { content?: Record<string, { example?: unknown; examples?: object }> }>;
}

describe('API documentation', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  it('keeps the committed openapi file in step with the code', () => {
    const committed = readFileSync(join(__dirname, '..', '..', OPENAPI_FILE), 'utf8');
    // Run "npm run openapi:export" after changing an endpoint, then commit docs/api/openapi.yaml.
    expect(openApiYaml(t.app)).toBe(committed);
  });

  it('documents every operation with examples', () => {
    const doc = createOpenApiDocument(t.app);
    const operations = Object.entries(doc.paths).flatMap(([path, item]) =>
      (['get', 'post', 'patch', 'delete'] as const)
        .filter((method) => item[method])
        .map((method) => ({ name: `${method.toUpperCase()} ${path}`, op: item[method] as unknown as Operation })),
    );
    expect(operations.length).toBeGreaterThan(0);
    for (const { name, op } of operations) {
      if (op.requestBody) {
        const media = Object.values(op.requestBody.content)[0];
        expect([name, media.examples ?? media.example]).toEqual([name, expect.anything()]);
      }
      for (const [status, response] of Object.entries(op.responses)) {
        if (status === '204') continue;
        const media = response.content ? Object.values(response.content)[0] : undefined;
        expect([name, status, media?.example ?? media?.examples]).toEqual([name, status, expect.anything()]);
      }
    }
    const publicOps = operations
      .filter(({ op }) => Array.isArray(op.security) && op.security.length === 0)
      .map(({ name }) => name);
    expect(publicOps.sort()).toEqual(['POST /api/v1/auth/login', 'POST /api/v1/auth/refresh']);
  });
});
