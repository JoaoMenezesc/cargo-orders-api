import { randomUUID } from 'node:crypto';
import {
  ConcurrentStatusChangeError,
  InvalidCursorError,
  InvalidStatusTransitionError,
  OrderNotFoundError,
} from './order.errors';
import { CreateOrderInput } from './order.schemas';
import { OrdersService } from './orders.service';
import { InMemoryOrdersRepository } from './testing/in-memory-orders.repository';

const steelCoils: CreateOrderInput = {
  customerName: 'Acme Steel',
  origin: 'Aracaju/SE',
  destination: 'Salvador/BA',
  weightKg: 27_500,
};

describe('OrdersService', () => {
  let repository: InMemoryOrdersRepository;
  let service: OrdersService;

  beforeEach(() => {
    repository = new InMemoryOrdersRepository();
    service = new OrdersService(repository);
  });

  describe('create', () => {
    it('starts in CREATED with one history row', async () => {
      const order = await service.create(steelCoils);

      expect(order).toMatchObject({ ...steelCoils, status: 'CREATED' });
      expect(order.history).toEqual([
        expect.objectContaining({ fromStatus: null, toStatus: 'CREATED' }),
      ]);
    });
  });

  describe('get', () => {
    it('throws OrderNotFoundError for an unknown id', async () => {
      await expect(service.get(randomUUID())).rejects.toBeInstanceOf(
        OrderNotFoundError,
      );
    });
  });

  describe('changeStatus', () => {
    it('records every step of a delivery in order', async () => {
      const { id } = await service.create(steelCoils);

      await service.changeStatus(id, { status: 'SCHEDULED' });
      await service.changeStatus(id, {
        status: 'IN_TRANSIT',
        note: 'Truck left the yard at 06:10',
      });
      const delivered = await service.changeStatus(id, { status: 'DELIVERED' });

      expect(delivered.status).toBe('DELIVERED');
      expect(delivered.history.map((h) => [h.fromStatus, h.toStatus])).toEqual([
        [null, 'CREATED'],
        ['CREATED', 'SCHEDULED'],
        ['SCHEDULED', 'IN_TRANSIT'],
        ['IN_TRANSIT', 'DELIVERED'],
      ]);
      expect(delivered.history[2]?.note).toBe('Truck left the yard at 06:10');
    });

    it('refuses a transition the state machine does not allow', async () => {
      const { id } = await service.create(steelCoils);

      await expect(
        service.changeStatus(id, { status: 'DELIVERED' }),
      ).rejects.toEqual(
        new InvalidStatusTransitionError('CREATED', 'DELIVERED'),
      );
      expect((await service.get(id)).history).toHaveLength(1);
    });

    it('throws OrderNotFoundError for an unknown id', async () => {
      await expect(
        service.changeStatus(randomUUID(), { status: 'SCHEDULED' }),
      ).rejects.toBeInstanceOf(OrderNotFoundError);
    });

    it('detects a change made by someone else between read and write', async () => {
      const { id } = await service.create(steelCoils);
      const read = repository.findById.bind(repository);
      // Another operator cancels the order right after this request read it.
      jest
        .spyOn(repository, 'findById')
        .mockImplementationOnce(async (orderId) => {
          const order = await read(orderId);
          repository.forceStatus(orderId, 'CANCELED');
          return order;
        });

      await expect(
        service.changeStatus(id, { status: 'SCHEDULED' }),
      ).rejects.toBeInstanceOf(ConcurrentStatusChangeError);
    });
  });

  describe('list', () => {
    async function createMany(count: number): Promise<string[]> {
      const ids: string[] = [];
      for (let i = 0; i < count; i++) {
        ids.push((await service.create(steelCoils)).id);
      }
      return ids;
    }

    it('walks every order exactly once, newest first', async () => {
      const ids = await createMany(5);

      const seen: string[] = [];
      let cursor: string | undefined;
      do {
        const page = await service.list({ limit: 2, cursor });
        seen.push(...page.data.map((o) => o.id));
        cursor = page.nextCursor ?? undefined;
      } while (cursor);

      expect(seen).toEqual([...ids].reverse());
    });

    it('returns no cursor when everything fits in one page', async () => {
      await createMany(3);

      const page = await service.list({ limit: 3 });

      expect(page.data).toHaveLength(3);
      expect(page.nextCursor).toBeNull();
    });

    it('filters by status', async () => {
      const [first] = await createMany(3);
      await service.changeStatus(first!, { status: 'CANCELED' });

      const page = await service.list({ status: 'CANCELED', limit: 10 });

      expect(page.data.map((o) => o.id)).toEqual([first]);
    });

    it('rejects a cursor it did not issue', async () => {
      await expect(
        service.list({ limit: 10, cursor: 'made-up' }),
      ).rejects.toBeInstanceOf(InvalidCursorError);
    });
  });
});
