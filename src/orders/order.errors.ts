import { OrderStatus } from './order-status';

/**
 * Domain errors. The service throws these without knowing about HTTP;
 * ProblemDetailsFilter turns each one into a status code in a single place.
 */
export abstract class DomainError extends Error {
  abstract readonly type: string;
  abstract readonly title: string;
}

export class OrderNotFoundError extends DomainError {
  readonly type = 'order-not-found';
  readonly title = 'Order not found';

  constructor(readonly orderId: string) {
    super(`Order ${orderId} does not exist.`);
  }
}

export class InvalidStatusTransitionError extends DomainError {
  readonly type = 'invalid-status-transition';
  readonly title = 'Invalid status transition';

  constructor(
    readonly from: OrderStatus,
    readonly to: OrderStatus,
  ) {
    super(`An order cannot go from ${from} to ${to}.`);
  }
}

export class InvalidCursorError extends DomainError {
  readonly type = 'invalid-cursor';
  readonly title = 'Invalid cursor';

  constructor() {
    super('The cursor is not one returned by this API. Start from page one.');
  }
}

/** Someone else changed the status between our read and our write. */
export class ConcurrentStatusChangeError extends DomainError {
  readonly type = 'concurrent-status-change';
  readonly title = 'Order changed by another request';

  constructor(readonly orderId: string) {
    super(
      `Order ${orderId} changed status while this request was running. Reload it and try again.`,
    );
  }
}
