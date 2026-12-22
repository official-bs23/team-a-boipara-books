import { INestApplication } from '@nestjs/common';
import { stringify } from 'yaml';
import { createOpenApiDocument } from './openapi';

/** Relative to the api/ folder: the committed file lives at the repository root in docs/api/. */
export const OPENAPI_FILE = '../docs/api/openapi.yaml';

/** The OpenAPI document as YAML, exactly as committed in docs/api/openapi.yaml. */
export function openApiYaml(app: INestApplication): string {
  return stringify(createOpenApiDocument(app), { lineWidth: 0, aliasDuplicateObjects: false });
}
