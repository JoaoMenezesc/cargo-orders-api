import {
  ALLOWED_TRANSITIONS,
  OrderStatus,
  canTransition,
  isFinal,
} from './order-status';

const ALL = Object.values(OrderStatus);

describe('order status machine', () => {
  it.each([
    [OrderStatus.CREATED, OrderStatus.SCHEDULED],
    [OrderStatus.CREATED, OrderStatus.CANCELED],
    [OrderStatus.SCHEDULED, OrderStatus.IN_TRANSIT],
    [OrderStatus.SCHEDULED, OrderStatus.CANCELED],
    [OrderStatus.IN_TRANSIT, OrderStatus.DELIVERED],
  ])('allows %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(true);
  });

  it.each([
    [OrderStatus.CREATED, OrderStatus.IN_TRANSIT],
    [OrderStatus.CREATED, OrderStatus.DELIVERED],
    [OrderStatus.SCHEDULED, OrderStatus.DELIVERED],
    [OrderStatus.IN_TRANSIT, OrderStatus.CANCELED],
    [OrderStatus.DELIVERED, OrderStatus.CANCELED],
    [OrderStatus.CANCELED, OrderStatus.SCHEDULED],
  ])('rejects %s -> %s', (from, to) => {
    expect(canTransition(from, to)).toBe(false);
  });

  it('never allows staying in the same status', () => {
    for (const status of ALL) {
      expect(canTransition(status, status)).toBe(false);
    }
  });

  it('treats only DELIVERED and CANCELED as final', () => {
    expect(ALL.filter(isFinal)).toEqual([
      OrderStatus.DELIVERED,
      OrderStatus.CANCELED,
    ]);
  });

  it('reaches every status from CREATED', () => {
    const reachable = new Set<OrderStatus>([OrderStatus.CREATED]);
    // A Set visits items added during iteration, so this is a full search.
    for (const from of reachable) {
      ALLOWED_TRANSITIONS[from].forEach((to) => reachable.add(to));
    }
    expect(reachable).toEqual(new Set(ALL));
  });
});
