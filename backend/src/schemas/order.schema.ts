import { z } from 'zod';
import { cartItemsSchema } from './cart.schema.js';

export const createOrderRequestSchema = z.object({
  customerName: z.string().trim().min(1, 'Name is required').max(100),
  customerEmail: z.email().max(254),
  items: cartItemsSchema,
});

// Validating the format up front turns a malformed id into a 400 instead of a database error.
export const orderIdParamsSchema = z.object({
  id: z.uuid(),
});

export type CreateOrderInput = z.infer<typeof createOrderRequestSchema>;
