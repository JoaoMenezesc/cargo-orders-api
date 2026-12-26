import { z } from 'zod';
import { OrderStatus } from './order-status';

/**
 * What the API sends back, as documented in /docs. Dates are ISO strings here
 * because this is the JSON the client sees, not the Date the service handles.
 * The e2e tests parse real responses with these schemas, so a field that
 * changes in one place and not in the other breaks the build.
 */
const isoDate = z.iso.datetime();

const statusChangeResponse = z
  .strictObject({
    id: z.uuid(),
    fromStatus: z.enum(OrderStatus).nullable(),
    toStatus: z.enum(OrderStatus),
    note: z.string().nullable(),
    createdAt: isoDate,
  })
  .meta({ id: 'StatusChange' });

const orderFields = {
  id: z.uuid(),
  customerName: z.string(),
  origin: z.string(),
  destination: z.string(),
  weightKg: z.int(),
  status: z.enum(OrderStatus),
  createdAt: isoDate,
  updatedAt: isoDate,
};

const orderResponse = z.strictObject(orderFields).meta({ id: 'Order' });

export const orderDetailsResponse = z.strictObject({
  ...orderFields,
  history: z.array(statusChangeResponse),
});

export const orderPageResponse = z.strictObject({
  data: z.array(orderResponse),
  nextCursor: z
    .string()
    .nullable()
    .describe('Send it back as `cursor` to get the next page.'),
});
