import {
  INestApplication,
  RequestMethod,
  StandardSchemaValidationPipe,
} from '@nestjs/common';
import { ProblemDetailsFilter } from './common/problem-details.filter';
import { setupDocs } from './docs.setup';

/**
 * Everything main.ts applies to the app. The e2e tests call it too, so they
 * exercise the same routes, validation and error format as production.
 */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('v1', {
    exclude: [{ path: 'health', method: RequestMethod.GET }],
  });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.useGlobalFilters(new ProblemDetailsFilter());
  setupDocs(app);
  app.enableShutdownHooks();
}
