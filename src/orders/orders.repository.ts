import { OrderStatus } from './order-status';
import { CreateOrderInput } from './order.schemas';
import { Order, OrderDetails } from './order.types';

/** Position of the last item of a page. Listing is newest first. */
export interface PageAfter {
  createdAt: Date;
  id: string;
}

export interface ListParams {
  status?: OrderStatus;
  take: number;
  after?: PageAfter;
}

export interface ChangeStatusParams {
  id: string;
  /** The status the service saw. The write only happens if it still holds. */
  expectedFrom: OrderStatus;
  to: OrderStatus;
  note?: string;
}

/**
 * Data access for orders. An abstract class doubles as the injection token,
 * so the service depends on this contract and tests can swap the database
 * for an in-memory version.
 */
export abstract class OrdersRepository {
  abstract create(input: CreateOrderInput): Promise<OrderDetails>;
  abstract findById(id: string): Promise<OrderDetails | null>;
  abstract list(params: ListParams): Promise<Order[]>;
  /** Returns null when the order is no longer in `expectedFrom`. */
  abstract changeStatus(
    params: ChangeStatusParams,
  ): Promise<OrderDetails | null>;
}
