import type { Request, Response } from 'express';
import { createOrderRequestSchema, orderIdParamsSchema } from '../schemas/order.schema.js';
import * as orderService from '../services/order.service.js';

export async function createOrder(req: Request, res: Response): Promise<void> {
  const input = createOrderRequestSchema.parse(req.body);
  const order = await orderService.createOrder(input);
  res.status(201).location(`/api/orders/${order.id}`).json(order);
}

export async function getOrder(req: Request, res: Response): Promise<void> {
  const { id } = orderIdParamsSchema.parse(req.params);
  const order = await orderService.getOrder(id);
  res.json(order);
}
