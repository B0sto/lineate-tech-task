import type { Request, Response } from 'express';
import * as productsService from '../services/products.service.js';

export async function listProducts(_req: Request, res: Response): Promise<void> {
  const products = await productsService.listProducts();
  res.json(products);
}
