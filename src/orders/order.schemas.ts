import { z } from 'zod';
import { OrderStatus } from './order-status';

const place = z.string().trim().min(2).max(120);

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  origin: place,
  destination: place,
  // A truck in Brazil carries at most ~74 t (bitrem). Anything above is a typo.
  weightKg: z.number().int().positive().max(74_000),
});
export type CreateOrderInput = z.infer<typeof createOrderSchema>;

export const changeStatusSchema = z.object({
  status: z.enum(OrderStatus),
  note: z.string().trim().max(500).optional(),
});
export type ChangeStatusInput = z.infer<typeof changeStatusSchema>;

export const listOrdersSchema = z.object({
  status: z.enum(OrderStatus).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().min(1).optional(),
});
export type ListOrdersQuery = z.infer<typeof listOrdersSchema>;

export const orderIdSchema = z.uuid();
