import type { Request, Response } from 'express';
import { cartQuoteRequestSchema } from '../schemas/cart.schema.js';
import * as cartService from '../services/cart.service.js';

export async function quoteCart(req: Request, res: Response): Promise<void> {
  const { items } = cartQuoteRequestSchema.parse(req.body);
  const quote = await cartService.quoteCart(items);
  res.json(quote);
}
