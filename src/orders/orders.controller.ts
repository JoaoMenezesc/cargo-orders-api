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
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
} from '@nestjs/swagger';
import { ApiProblems } from '../common/api-problem.decorator';
import {
  type ChangeStatusInput,
  changeStatusSchema,
  type CreateOrderInput,
  createOrderSchema,
  type ListOrdersQuery,
  listOrdersSchema,
  orderIdSchema,
} from './order.schemas';
import { orderDetailsResponse, orderPageResponse } from './order.responses';
import { OrderDetails, OrderPage } from './order.types';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Create an order' })
  @ApiCreatedResponse({ standardSchema: orderDetailsResponse })
  @ApiProblems({ 400: 'Invalid fields' })
  create(
    @Body({ schema: createOrderSchema }) body: CreateOrderInput,
  ): Promise<OrderDetails> {
    return this.orders.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List orders, newest first' })
  @ApiOkResponse({ standardSchema: orderPageResponse })
  @ApiProblems({ 400: 'Invalid filter or cursor' })
  list(
    @Query({ schema: listOrdersSchema }) query: ListOrdersQuery,
  ): Promise<OrderPage> {
    return this.orders.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get an order with its history' })
  @ApiOkResponse({ standardSchema: orderDetailsResponse })
  @ApiProblems({ 400: 'The id is not a UUID', 404: 'Unknown order' })
  get(
    @Param('id', { schema: orderIdSchema }) id: string,
  ): Promise<OrderDetails> {
    return this.orders.get(id);
  }

  // A status change is an action with its own history row, so it is a POST
  // to a sub-resource instead of a PATCH on the order.
  @Post(':id/status')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Move an order to another status' })
  @ApiOkResponse({ standardSchema: orderDetailsResponse })
  @ApiProblems({
    400: 'Invalid fields',
    404: 'Unknown order',
    409: 'Transition not allowed, or another request changed the order first',
  })
  changeStatus(
    @Param('id', { schema: orderIdSchema }) id: string,
    @Body({ schema: changeStatusSchema }) body: ChangeStatusInput,
  ): Promise<OrderDetails> {
    return this.orders.changeStatus(id, body);
  }
}
