import { Injectable } from '@nestjs/common';
import { decodeCursor, encodeCursor } from './cursor';
import { canTransition } from './order-status';
import {
  ConcurrentStatusChangeError,
  InvalidCursorError,
  InvalidStatusTransitionError,
  OrderNotFoundError,
} from './order.errors';
import {
  ChangeStatusInput,
  CreateOrderInput,
  ListOrdersQuery,
} from './order.schemas';
import { OrderDetails, OrderPage } from './order.types';
import { OrdersRepository } from './orders.repository';

@Injectable()
export class OrdersService {
  constructor(private readonly orders: OrdersRepository) {}

  create(input: CreateOrderInput): Promise<OrderDetails> {
    return this.orders.create(input);
  }

  async get(id: string): Promise<OrderDetails> {
    const order = await this.orders.findById(id);
    if (!order) throw new OrderNotFoundError(id);
    return order;
  }

  async list({ status, limit, cursor }: ListOrdersQuery): Promise<OrderPage> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    if (after === null) throw new InvalidCursorError();

    // Ask for one extra row: if it comes back, there is a next page.
    const rows = await this.orders.list({ status, take: limit + 1, after });
    const data = rows.slice(0, limit);
    const last = data.at(-1);
    const nextCursor = rows.length > limit && last ? encodeCursor(last) : null;
    return { data, nextCursor };
  }

  async changeStatus(
    id: string,
    { status, note }: ChangeStatusInput,
  ): Promise<OrderDetails> {
    const order = await this.get(id);
    if (!canTransition(order.status, status)) {
      throw new InvalidStatusTransitionError(order.status, status);
    }

    const updated = await this.orders.changeStatus({
      id,
      expectedFrom: order.status,
      to: status,
      note,
    });
    if (!updated) throw new ConcurrentStatusChangeError(id);
    return updated;
  }
}
