-- Prisma schema cannot express CHECK constraints, so they are added by hand.
-- A last line of defence: even a bug in the code can never store a negative
-- price or oversell a product into negative stock.
ALTER TABLE "products" ADD CONSTRAINT "products_price_cents_non_negative" CHECK ("price_cents" >= 0);
ALTER TABLE "products" ADD CONSTRAINT "products_stock_non_negative" CHECK ("stock" >= 0);
