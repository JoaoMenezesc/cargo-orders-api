import { OrderStatus } from '../generated/prisma/enums';

export { OrderStatus };

/**
 * Which status an order may move to from each status.
 *
 * CREATED ──► SCHEDULED ──► IN_TRANSIT ──► DELIVERED
 *    │            │
 *    └────────────┴──► CANCELED
 *
 * A load that already left the yard cannot be canceled through the API:
 * in real operations that becomes a return trip, which is a new order.
 */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<OrderStatus, readonly OrderStatus[]>
> = {
  CREATED: [OrderStatus.SCHEDULED, OrderStatus.CANCELED],
  SCHEDULED: [OrderStatus.IN_TRANSIT, OrderStatus.CANCELED],
  IN_TRANSIT: [OrderStatus.DELIVERED],
  DELIVERED: [],
  CANCELED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function isFinal(status: OrderStatus): boolean {
  return ALLOWED_TRANSITIONS[status].length === 0;
}
