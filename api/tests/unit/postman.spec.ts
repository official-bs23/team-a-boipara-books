import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

interface Item {
  name: string;
  item?: Item[];
  request?: { method: string; url: { path: string[] } };
}
interface Environment {
  values: { key: string; value: string }[];
}

const DOCS = join(__dirname, '..', '..', '..', 'docs', 'api');
const read = (file: string) => readFileSync(join(DOCS, file), 'utf8');
const environment = (name: string) => {
  const { values } = JSON.parse(read(`postman/${name}.postman_environment.json`)) as Environment;
  return Object.fromEntries(values.map(({ key, value }) => [key, value]));
};

describe('the Postman files', () => {
  it('have a request for every operation in the API document', () => {
    const { paths } = parse(read('openapi.yaml')) as { paths: Record<string, object> };
    const documented = Object.entries(paths).flatMap(([path, item]) =>
      Object.keys(item).map((method) => `${method.toUpperCase()} ${path.replace(/\{\w+\}/g, '{}')}`),
    );
    const requests = (items: Item[]): string[] =>
      items.flatMap(({ item, request }) => [
        ...(item ? requests(item) : []),
        ...(request ? [`${request.method} /${request.url.path.join('/').replace(/\{\{\w+\}\}/g, '{}')}`] : []),
      ]);
    const collection = JSON.parse(read('postman/boipara-books.postman_collection.json')) as { item: Item[] };
    const sent = new Set(requests(collection.item));
    expect(documented.filter((operation) => !sent.has(operation))).toEqual([]);
    const known = new Set([...documented, 'GET /api/v1/health']);
    expect([...sent].filter((request) => !known.has(request))).toEqual([]);
  });

  it('have the same settings for every environment, and no password outside local', () => {
    const [local, staging, production] = ['local', 'staging', 'production'].map(environment);
    expect(Object.keys(staging)).toEqual(Object.keys(local));
    expect(Object.keys(production)).toEqual(Object.keys(local));
    expect([staging.password, production.password]).toEqual(['', '']);
    expect(production.writes_allowed).toBe('false');
  });
});
