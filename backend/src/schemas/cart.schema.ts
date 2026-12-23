import { z } from 'zod';

export const MAX_QUANTITY_PER_ITEM = 99;
const MAX_ITEMS_PER_CART = 50;

// z.object() strips unknown keys, so a client-sent price never reaches the services.
const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM),
});

export const cartItemsSchema = z
  .array(cartItemSchema)
  .min(1, 'Cart must contain at least one item')
  .max(MAX_ITEMS_PER_CART)
  .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
    message: 'Each product may appear only once',
  });

export const cartQuoteRequestSchema = z.object({
  items: cartItemsSchema,
});

export type CartItemInput = z.infer<typeof cartItemSchema>;
