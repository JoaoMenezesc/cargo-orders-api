import { randomUUID } from 'node:crypto';
import { CreateOrderInput } from '../order.schemas';
import { Order, OrderDetails } from '../order.types';
import {
  ChangeStatusParams,
  ListParams,
  OrdersRepository,
} from '../orders.repository';

/**
 * Same contract as the Prisma repository, kept in a Map. Lets the service
 * tests run in milliseconds without a database. The e2e tests cover the real one.
 */
export class InMemoryOrdersRepository extends OrdersRepository {
  private readonly rows = new Map<string, OrderDetails>();
  private clock = Date.parse('2026-12-01T12:00:00Z');

  /** Each call is one millisecond later, so ordering is deterministic. */
  private now(): Date {
    this.clock += 1;
    return new Date(this.clock);
  }

  create(input: CreateOrderInput): Promise<OrderDetails> {
    const now = this.now();
    const order: OrderDetails = {
      id: randomUUID(),
      ...input,
      status: 'CREATED',
      createdAt: now,
      updatedAt: now,
      history: [
        {
          id: randomUUID(),
          fromStatus: null,
          toStatus: 'CREATED',
          note: null,
          createdAt: now,
        },
      ],
    };
    this.rows.set(order.id, order);
    return Promise.resolve(structuredClone(order));
  }

  findById(id: string): Promise<OrderDetails | null> {
    const order = this.rows.get(id);
    return Promise.resolve(order ? structuredClone(order) : null);
  }

  list({ status, take, after }: ListParams): Promise<Order[]> {
    const page = [...this.rows.values()]
      .filter((o) => !status || o.status === status)
      .sort(
        (a, b) =>
          b.createdAt.getTime() - a.createdAt.getTime() ||
          // Plain string comparison, the same order Postgres uses for UUIDs.
          (a.id < b.id ? 1 : -1),
      )
      .filter(
        (o) =>
          !after ||
          o.createdAt < after.createdAt ||
          (o.createdAt.getTime() === after.createdAt.getTime() &&
            o.id < after.id),
      )
      .slice(0, take)
      .map(({ history: _history, ...order }) => order);
    return Promise.resolve(structuredClone(page));
  }

  changeStatus({
    id,
    expectedFrom,
    to,
    note,
  }: ChangeStatusParams): Promise<OrderDetails | null> {
    const order = this.rows.get(id);
    if (!order || order.status !== expectedFrom) return Promise.resolve(null);

    const now = this.now();
    order.status = to;
    order.updatedAt = now;
    order.history.push({
      id: randomUUID(),
      fromStatus: expectedFrom,
      toStatus: to,
      note: note ?? null,
      createdAt: now,
    });
    return Promise.resolve(structuredClone(order));
  }

  /** Test helper: changes the status behind the service's back. */
  forceStatus(id: string, status: Order['status']): void {
    const order = this.rows.get(id);
    if (order) order.status = status;
  }
}
