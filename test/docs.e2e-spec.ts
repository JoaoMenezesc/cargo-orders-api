import request from 'supertest';
import type { App } from 'supertest/types';
import {
  orderDetailsResponse,
  orderPageResponse,
} from '../src/orders/order.responses';
import { createTestApp, TestApp } from './support/create-app';

interface OpenApiDocument {
  paths: Record<
    string,
    Record<
      string,
      {
        parameters?: { name: string; in: string }[];
        requestBody?: { content: Record<string, { schema: object }> };
        responses: Record<string, { content?: Record<string, object> }>;
      }
    >
  >;
}

describe('API docs (e2e)', () => {
  let ctx: TestApp;
  let http: App;
  let document: OpenApiDocument;

  beforeAll(async () => {
    ctx = await createTestApp();
    http = ctx.app.getHttpServer() as App;
    const res = await request(http).get('/docs/openapi.json').expect(200);
    document = res.body as OpenApiDocument;
  });

  beforeEach(() => ctx.reset());

  afterAll(() => ctx.app.close());

  it('serves Swagger UI', async () => {
    await request(http).get('/docs').expect(200).expect('content-type', /html/);
  });

  it('lists every route', () => {
    const routes = Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(routes.sort()).toEqual([
      'GET /health',
      'GET /v1/orders',
      'GET /v1/orders/{id}',
      'POST /v1/orders',
      'POST /v1/orders/{id}/status',
    ]);
  });

  it('takes the request body from the Zod schema', () => {
    const body = document.paths['/v1/orders'].post.requestBody;
    expect(body?.content['application/json'].schema).toMatchObject({
      type: 'object',
      required: ['customerName', 'origin', 'destination', 'weightKg'],
      properties: { weightKg: { type: 'integer', maximum: 74_000 } },
    });
  });

  it('takes the query parameters from the Zod schema', () => {
    const names = document.paths['/v1/orders'].get.parameters?.map(
      (p) => `${p.in}:${p.name}`,
    );
    expect(names).toEqual(['query:status', 'query:limit', 'query:cursor']);
  });

  it('documents errors as problem details', () => {
    const { responses } = document.paths['/v1/orders/{id}/status'].post;
    for (const status of ['400', '404', '409']) {
      expect(Object.keys(responses[status].content ?? {})).toEqual([
        'application/problem+json',
      ]);
    }
  });

  it('matches what the API really answers', async () => {
    const created = await request(http)
      .post('/v1/orders')
      .send({
        customerName: 'Acme Steel',
        origin: 'Aracaju/SE',
        destination: 'Salvador/BA',
        weightKg: 27_500,
      })
      .expect(201);
    orderDetailsResponse.parse(created.body);

    const page = await request(http).get('/v1/orders').expect(200);
    expect(orderPageResponse.parse(page.body).data).toHaveLength(1);
  });
});
