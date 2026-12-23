import { Router } from 'express';
import { createOrder, getOrder } from '../controllers/order.controller.js';

export const orderRouter = Router();

orderRouter.post('/', createOrder);
orderRouter.get('/:id', getOrder);
