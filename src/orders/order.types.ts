import { OrderStatus } from './order-status';

export interface Order {
  id: string;
  customerName: string;
  origin: string;
  destination: string;
  weightKg: number;
  status: OrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatusChange {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  createdAt: Date;
}

/** An order with its tracking history, oldest change first. */
export interface OrderDetails extends Order {
  history: StatusChange[];
}

export interface OrderPage {
  data: Order[];
  /** Pass it back as `cursor` to get the next page; null on the last page. */
  nextCursor: string | null;
}
