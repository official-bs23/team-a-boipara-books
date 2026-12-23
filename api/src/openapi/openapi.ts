import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

export const DOCS_PATH = 'api/docs';

/** Operations that need no token; they carry `security: []` so the global bearer requirement does not apply. */
export const PUBLIC_OPERATIONS = new Set(['AuthController_login', 'AuthController_refresh']);

export function createOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Boipara Books API')
    .setDescription(
      'REST API for Boipara Books: customers, enquiries and follow-ups, employees, leave, attendance and the roster, ' +
        'and the rule that an open order is never left with someone who is away. ' +
        'Errors are application/problem+json with a stable code. Amounts are whole taka (BDT). ' +
        'Dates are Asia/Dhaka calendar dates; times are ISO 8601 with +06:00. ' +
        'A record that is not yours answers 404; an action your role may not do answers 403.',
    )
    .setVersion('1.0.0')
    .setLicense('Proprietary', 'https://boipara.example/licence')
    .addServer('/', 'The API this document is served from')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'bearer')
    .addSecurityRequirements('bearer')
    .build();
  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controller, method) => `${controller}_${method}`,
  });
  for (const item of Object.values(document.paths)) {
    for (const operation of [item.get, item.post, item.put, item.patch, item.delete]) {
      if (operation?.operationId && PUBLIC_OPERATIONS.has(operation.operationId)) operation.security = [];
    }
  }
  return document;
}
