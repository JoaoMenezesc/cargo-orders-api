import request from 'supertest';
import type { App } from 'supertest/types';
import { OrdersRepository } from '../src/orders/orders.repository';
import { createTestApp, TestApp } from './support/create-app';

const steelCoils = {
  customerName: 'Acme Steel',
  origin: 'Aracaju/SE',
  destination: 'Salvador/BA',
  weightKg: 27_500,
};

describe('Orders API (e2e)', () => {
  let ctx: TestApp;
  let http: App;

  beforeAll(async () => {
    ctx = await createTestApp();
    http = ctx.app.getHttpServer() as App;
  });

  beforeEach(() => ctx.reset());

  afterAll(() => ctx.app.close());

  async function createOrder(body: object = steelCoils): Promise<string> {
    const res = await request(http).post('/v1/orders').send(body).expect(201);
    return (res.body as { id: string }).id;
  }

  describe('GET /health', () => {
    it('reports the database as up', async () => {
      await request(http)
        .get('/health')
        .expect(200, { status: 'ok', database: 'up' });
    });
  });

  describe('POST /v1/orders', () => {
    it('creates the order with its first history row', async () => {
      const res = await request(http)
        .post('/v1/orders')
        .send({ ...steelCoils, customerName: '  Acme Steel  ' })
        .expect(201);

      expect(res.body).toMatchObject({
        ...steelCoils,
        status: 'CREATED',
        history: [{ fromStatus: null, toStatus: 'CREATED', note: null }],
      });
    });

    it('answers 400 with one message per invalid field', async () => {
      const res = await request(http)
        .post('/v1/orders')
        .send({ customerName: 'X', origin: 'Aracaju/SE', weightKg: -5 })
        .expect(400)
        .expect('content-type', /application\/problem\+json/);

      expect(res.body).toMatchObject({
        type: 'about:blank',
        title: 'Bad request',
        status: 400,
        instance: '/v1/orders',
      });
      const errors = (res.body as { errors: string[] }).errors.join('\n');
      expect(errors).toMatch(/customerName/);
      expect(errors).toMatch(/destination/);
      expect(errors).toMatch(/weightKg/);
      expect(await ctx.prisma.order.count()).toBe(0);
    });
  });

  describe('GET /v1/orders/:id', () => {
    it('answers 404 as problem details for an unknown order', async () => {
      const id = '6f1c8a52-3b0e-4d47-9c1a-2e5b7d9f0a13';
      const res = await request(http).get(`/v1/orders/${id}`).expect(404);

      expect(res.body).toMatchObject({
        type: '/problems/order-not-found',
        status: 404,
        detail: `Order ${id} does not exist.`,
      });
    });

    it('answers 400 when the id is not a UUID', async () => {
      await request(http).get('/v1/orders/123').expect(400);
    });
  });

  describe('POST /v1/orders/:id/status', () => {
    it('takes an order from CREATED to DELIVERED', async () => {
      const id = await createOrder();

      for (const status of ['SCHEDULED', 'IN_TRANSIT', 'DELIVERED']) {
        await request(http)
          .post(`/v1/orders/${id}/status`)
          .send({ status })
          .expect(200);
      }

      const res = await request(http).get(`/v1/orders/${id}`).expect(200);
      const body = res.body as {
        status: string;
        history: { toStatus: string }[];
      };
      expect(body.status).toBe('DELIVERED');
      expect(body.history.map((h) => h.toStatus)).toEqual([
        'CREATED',
        'SCHEDULED',
        'IN_TRANSIT',
        'DELIVERED',
      ]);
    });

    it('answers 409 for a transition the state machine forbids', async () => {
      const id = await createOrder();

      const res = await request(http)
        .post(`/v1/orders/${id}/status`)
        .send({ status: 'DELIVERED' })
        .expect(409);

      expect(res.body).toMatchObject({
        type: '/problems/invalid-status-transition',
        detail: 'An order cannot go from CREATED to DELIVERED.',
      });
    });

    it('lets only one of 10 simultaneous requests change the status', async () => {
      const id = await createOrder();

      // Hold every read until all 10 are done. Without this the first request
      // finishes before the others start and nothing races.
      const repository = ctx.app.get(OrdersRepository);
      const findById = repository.findById.bind(repository);
      let reads = 0;
      let release = (): void => undefined;
      const allRead = new Promise<void>((resolve) => (release = resolve));
      const spy = jest
        .spyOn(repository, 'findById')
        .mockImplementation(async (orderId) => {
          const order = await findById(orderId);
          if (++reads === 10) release();
          await allRead;
          return order;
        });

      const responses = await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          request(http)
            .post(`/v1/orders/${id}/status`)
            .send({ status: 'SCHEDULED', note: `operator ${i}` }),
        ),
      );

      spy.mockRestore();

      const statuses = responses.map((r) => r.status).sort((a, b) => a - b);
      expect(statuses).toEqual([200, ...Array<number>(9).fill(409)]);
      expect(
        await ctx.prisma.orderStatusChange.count({ where: { orderId: id } }),
      ).toBe(2);
    });
  });

  describe('GET /v1/orders', () => {
    it('pages through every order with the cursor, newest first', async () => {
      const created: string[] = [];
      for (let i = 0; i < 5; i++) created.push(await createOrder());

      const seen: string[] = [];
      let cursor: string | null = null;
      do {
        const res = await request(http)
          .get('/v1/orders')
          .query({ limit: 2, ...(cursor && { cursor }) })
          .expect(200);
        const page = res.body as {
          data: { id: string }[];
          nextCursor: string | null;
        };
        seen.push(...page.data.map((o) => o.id));
        cursor = page.nextCursor;
      } while (cursor);

      expect(seen).toEqual([...created].reverse());
    });

    it('filters by status', async () => {
      const canceled = await createOrder();
      await createOrder();
      await request(http)
        .post(`/v1/orders/${canceled}/status`)
        .send({ status: 'CANCELED' })
        .expect(200);

      const res = await request(http)
        .get('/v1/orders')
        .query({ status: 'CANCELED' })
        .expect(200);

      expect(res.body).toMatchObject({
        data: [{ id: canceled, status: 'CANCELED' }],
        nextCursor: null,
      });
    });

    it('answers 400 for a cursor the API did not issue', async () => {
      const res = await request(http)
        .get('/v1/orders')
        .query({ cursor: 'made-up' })
        .expect(400);

      expect(res.body).toMatchObject({ type: '/problems/invalid-cursor' });
    });
  });
});
