import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderInput } from './order.schemas';
import { Order, OrderDetails } from './order.types';
import {
  ChangeStatusParams,
  ListParams,
  OrdersRepository,
} from './orders.repository';

const withHistory = {
  history: {
    orderBy: { createdAt: 'asc' },
    omit: { orderId: true },
  },
} as const;

@Injectable()
export class PrismaOrdersRepository extends OrdersRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  create(input: CreateOrderInput): Promise<OrderDetails> {
    return this.prisma.order.create({
      data: {
        ...input,
        history: { create: { fromStatus: null, toStatus: 'CREATED' } },
      },
      include: withHistory,
    });
  }

  findById(id: string): Promise<OrderDetails | null> {
    return this.prisma.order.findUnique({
      where: { id },
      include: withHistory,
    });
  }

  list({ status, take, after }: ListParams): Promise<Order[]> {
    return this.prisma.order.findMany({
      where: {
        status,
        // Keyset pagination: rows strictly "older" than the last one seen.
        ...(after && {
          OR: [
            { createdAt: { lt: after.createdAt } },
            { createdAt: after.createdAt, id: { lt: after.id } },
          ],
        }),
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take,
    });
  }

  changeStatus({
    id,
    expectedFrom,
    to,
    note,
  }: ChangeStatusParams): Promise<OrderDetails | null> {
    return this.prisma.$transaction(async (tx) => {
      // Compare-and-set: the WHERE on the current status makes two requests
      // racing on the same order impossible to both succeed. Postgres locks
      // the row, so the second UPDATE sees the new status and matches 0 rows.
      const { count } = await tx.order.updateMany({
        where: { id, status: expectedFrom },
        data: { status: to },
      });
      if (count === 0) return null;

      await tx.orderStatusChange.create({
        data: { orderId: id, fromStatus: expectedFrom, toStatus: to, note },
      });
      return tx.order.findUnique({ where: { id }, include: withHistory });
    });
  }
}
