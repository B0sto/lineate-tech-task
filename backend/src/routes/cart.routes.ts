import { Router } from 'express';
import { quoteCart } from '../controllers/cart.controller.js';

export const cartRouter = Router();

cartRouter.post('/quote', quoteCart);
