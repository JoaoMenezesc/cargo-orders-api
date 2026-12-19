import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  type ChangeStatusInput,
  changeStatusSchema,
  type CreateOrderInput,
  createOrderSchema,
  type ListOrdersQuery,
  listOrdersSchema,
  orderIdSchema,
} from './order.schemas';
import { OrderDetails, OrderPage } from './order.types';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(
    @Body({ schema: createOrderSchema }) body: CreateOrderInput,
  ): Promise<OrderDetails> {
    return this.orders.create(body);
  }

  @Get()
  list(
    @Query({ schema: listOrdersSchema }) query: ListOrdersQuery,
  ): Promise<OrderPage> {
    return this.orders.list(query);
  }

  @Get(':id')
  get(
    @Param('id', { schema: orderIdSchema }) id: string,
  ): Promise<OrderDetails> {
    return this.orders.get(id);
  }

  // A status change is an action with its own history row, so it is a POST
  // to a sub-resource instead of a PATCH on the order.
  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  changeStatus(
    @Param('id', { schema: orderIdSchema }) id: string,
    @Body({ schema: changeStatusSchema }) body: ChangeStatusInput,
  ): Promise<OrderDetails> {
    return this.orders.changeStatus(id, body);
  }
}
