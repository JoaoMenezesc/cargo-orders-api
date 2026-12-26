import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/**
 * Swagger UI at /docs and the raw document at /docs/openapi.json. Request
 * bodies and query parameters come from the Zod schemas the controllers
 * already validate with, so there is no DTO class to keep in sync.
 */
export function setupDocs(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Cargo Orders API')
    .setDescription('Freight orders and their tracking history.')
    .setVersion('1')
    .build();

  SwaggerModule.setup(
    'docs',
    app,
    () => SwaggerModule.createDocument(app, config),
    { jsonDocumentUrl: 'docs/openapi.json' },
  );
}
