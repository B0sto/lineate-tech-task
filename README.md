# Mini E-commerce Checkout

A small full-stack shop: browse a product catalog, manage a cart, and place an order.
Prices and totals are always calculated on the server, stock is checked inside a database
transaction, and concurrent purchases can never oversell a product.

## Features

**Core**
- Product catalog with prices and stock levels
- Cart: add and remove items, change quantities (stored in the browser, survives a reload)
- Subtotal, shipping and total calculated by the server from database prices
- Checkout with name and email, followed by an order confirmation page
- Orders and order items persisted in PostgreSQL

**Inventory and orders**
- Stock check on every order: asking for more than is available returns `409 INSUFFICIENT_STOCK`
- Concurrent orders for the last items: exactly as many succeed as there is stock
- Order, items and stock update in one transaction: on any error nothing is saved
- Order statuses `PENDING`, `CONFIRMED` and `CANCELLED` (new orders are `PENDING`)
- The cart warns when an item has less stock than requested and blocks checkout until it is fixed

## Tech stack

| Part     | Technologies                                                       |
| -------- | ------------------------------------------------------------------ |
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, React Router             |
| Backend  | Node.js, Express 5, TypeScript, Prisma 7 (pg driver adapter), Zod   |
| Database | PostgreSQL 17 via Docker Compose                                   |
| Tests    | Vitest, Supertest (API, against a real database), React Testing Library |

## Project structure

```
docker-compose.yml            PostgreSQL, plus a separate shop_test database
backend/
  prisma/                     schema.prisma, migrations/, seed.ts (10 products)
  src/
    routes/                   URL -> controller
    controllers/              HTTP only: validate input with Zod, call a service, send the response
    services/                 business logic: pricing, cart quotes, orders and stock
    schemas/                  Zod request schemas
    middleware/errorHandler   the single error handler
    lib/prisma.ts             shared Prisma client
  tests/                      API and unit tests
frontend/
  src/
    pages/                    CatalogPage, CartPage, OrderConfirmationPage
    components/               ProductCard, CartLine, CheckoutForm, OrderSummary, ...
    context/                  CartContext (React Context + localStorage)
    api/                      typed fetch client and endpoint functions
    types/                    shared TypeScript types
```

## Getting started

Prerequisites: **Node.js 22+** and **Docker** (Docker Desktop on Windows).
The commands below are for Windows PowerShell.

1. Start PostgreSQL (it listens on host port **5433**, so it does not clash with a local PostgreSQL):

   ```powershell
   docker compose up -d
   ```

2. Start the backend (http://localhost:3000):

   ```powershell
   cd backend
   Copy-Item .env.example .env
   npm install          # also generates the Prisma client
   npm run db:deploy    # applies the migrations
   npm run db:seed      # adds 10 products (skipped if products already exist)
   npm run dev
   ```

3. In a second terminal, start the frontend (http://localhost:5173):

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

   The Vite dev server forwards `/api` to the backend, so no CORS setup is needed.

To start over with a fresh database, run `docker compose down -v`, then repeat steps 1 and 2.

## Running the tests

PostgreSQL must be running (`docker compose up -d`).

```powershell
cd backend
npm test             # API tests against the shop_test database
npm run typecheck
npm run lint

cd ..\frontend
npm test             # component and unit tests
npm run typecheck
npm run lint
```

The backend tests use their own database, `shop_test`, which Docker creates on first start.
Migrations are applied to it automatically before the run. As a safeguard, the tests refuse
to start if the database name does not end in `_test`, because they empty its tables.

What the tests cover:

| Requirement                                         | Where                                                |
| --------------------------------------------------- | ---------------------------------------------------- |
| Cart totals and quantity changes                    | `backend/tests/pricing.service.test.ts`, `cart.test.ts`, `frontend/src/context/*.test.ts*`, `CartPage.test.tsx` |
| Successful order creation with correct totals       | `backend/tests/orders.test.ts`                       |
| Prices sent by the client are not used              | `backend/tests/orders.test.ts`, `cart.test.ts`, `CheckoutForm.test.tsx` |
| Insufficient stock is rejected and nothing is saved | `backend/tests/orders.test.ts` (`inventory`)         |
| Two simultaneous orders for the last item           | `backend/tests/orders.test.ts` (`inventory`)         |

## API

All amounts are integer cents. Errors always have the same shape:

```json
{ "error": { "code": "INSUFFICIENT_STOCK", "message": "...", "details": { } } }
```

| Method | Path               | Description                                                     |
| ------ | ------------------ | --------------------------------------------------------------- |
| GET    | `/api/products`    | All products with `priceCents` and `stock`                      |
| POST   | `/api/cart/quote`  | Prices a cart from database prices; saves nothing               |
| POST   | `/api/orders`      | Creates an order, decreases stock; `201` with a `Location` header |
| GET    | `/api/orders/:id`  | One order with its items and status                             |

Create an order (the client sends only product ids and quantities):

```http
POST /api/orders
Content-Type: application/json

{
  "customerName": "Ada Lovelace",
  "customerEmail": "ada@example.com",
  "items": [{ "productId": 1, "quantity": 2 }]
}
```

Response `201 Created`:

```json
{
  "id": "0cead692-7418-436f-b635-5d6d911af6cb",
  "status": "PENDING",
  "customerName": "Ada Lovelace",
  "customerEmail": "ada@example.com",
  "subtotalCents": 25998,
  "shippingCents": 0,
  "totalCents": 25998,
  "createdAt": "2026-12-23T14:58:52.536Z",
  "items": [
    { "productId": 1, "productName": "Wireless Headphones", "unitPriceCents": 12999, "quantity": 2, "lineTotalCents": 25998 }
  ]
}
```

| Status | Code                 | When                                                        |
| ------ | -------------------- | ----------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`   | Invalid body or id; `details` lists the fields              |
| 404    | `PRODUCT_NOT_FOUND`  | Unknown product ids; `details.productIds` lists them        |
| 404    | `ORDER_NOT_FOUND`    | No order with this id                                       |
| 409    | `INSUFFICIENT_STOCK` | `details.items` lists `productId`, `requested`, `available` |

Shipping is a flat $5.00, free from a $50.00 subtotal.

## Technical decisions

**Money is stored as integer cents.** Floating point cannot represent most decimal amounts
exactly (`0.1 + 0.2 !== 0.3`), so every price and total is an `INTEGER` of cents. The frontend
divides by 100 only to display a value.

**The server is the only source of prices.** The client sends `productId` and `quantity`,
nothing else. Zod drops any other field, so a `priceCents` sent by a client never reaches
the services. Totals come from one pure module (`pricing.service.ts`) used by both the cart
quote and order creation, so the cart and the order can never disagree.

**A quote endpoint for the cart.** The cart lives in the browser, but its totals must come
from the server. `POST /api/cart/quote` prices a cart without saving anything. It reports
stock but does not reserve it, so carts that are never checked out do not block stock for
other customers.

**Overselling is prevented with a conditional update.** Inside the order transaction each
product's stock is decreased with
`UPDATE products SET stock = stock - $qty WHERE id = $id AND stock >= $qty`.
The update locks the row: a concurrent order for the same product waits, then re-checks
`stock >= $qty` against the new value and matches no row. If any update matches no row, the
transaction is rolled back and the API returns `409`. Two more details:
- Products are updated in `productId` order, so two multi-item orders always lock rows in
  the same order and cannot deadlock each other.
- Prices are read after the stock update, from rows this transaction already locked, so a
  price cannot change between being read and the order being committed.

This needs no `SERIALIZABLE` isolation level and no retry loop. It is covered by tests that
fire 2 and 8 simultaneous requests at a real PostgreSQL database.

**Orders keep a snapshot of the product.** `order_items` stores the product name and unit
price at purchase time, so a later change in the catalog never changes a past order.

**The database guards its own invariants.** CHECK constraints reject negative prices, negative
stock, a line total that is not `unit_price * quantity`, and an order total that is not
`subtotal + shipping`. A bug in the code cannot store inconsistent data. Prisma's schema
cannot express CHECK constraints, so they were added to the migration SQL by hand.

**Order ids are UUIDs.** There is no authentication, so the order id in the confirmation URL
is the only thing that protects an order. A random UUID cannot be guessed the way `/orders/42`
can.

**Layered backend with one error handler.** Routes map URLs to controllers, controllers only
handle HTTP, and services hold the business logic. Expected errors are thrown as `AppError`.
The error handler turns them, Zod errors and malformed JSON into the common JSON error format,
and hides the details of unexpected errors behind a generic `500`.

**Tests run against a real database.** Transactions, row locks and CHECK constraints are
exactly what an in-memory mock would get wrong, so the API tests use PostgreSQL. They use a
separate database (`shop_test`) and refuse to run on anything else.

**The cart is React Context plus localStorage.** It survives a reload without needing a cart
table. Because localStorage can be edited by the user, the saved cart is validated when it
is loaded: invalid and duplicate entries are dropped. Products that no longer exist are
removed when the server reports them.

**Pinned versions.** TypeScript is pinned to 6.0 because `typescript-eslint` does not support
7.x yet. The Prisma CLI and client are pinned to the same version (7.10.1), because they must
match and the CLI's latest release is already 8.x.

## Possible improvements

- **Order status changes.** Add an authenticated back-office endpoint to move orders from
  `PENDING` to `CONFIRMED` or `CANCELLED`, putting the stock back on cancellation. A payment
  provider would normally confirm an order through a webhook.
- **Idempotent order creation.** Accept an `Idempotency-Key` header, so a retry after a
  network error cannot create the same order twice. The UI already prevents double clicks.
- **Stock reservation during checkout.** Hold stock for a few minutes once checkout starts,
  so a customer does not lose items while typing their details.
- **Accounts and order history.** Authentication, a user's past orders, and a server-side
  cart shared across devices.
- **Shared API contract.** Generate the frontend types from an OpenAPI spec, or share the Zod
  schemas, so the two sides cannot drift apart.
- **Catalog features.** Product images, categories, search and pagination.
- **Production readiness.** Containers for the backend and frontend, CI that runs tests and
  lint on every pull request, structured logging, security headers, rate limiting and health
  checks that include the database.
- **End-to-end tests.** A few Playwright tests for the full browse, cart and checkout flow in
  a real browser.
- **Money beyond one currency.** Currency per product, taxes, and discount codes.
