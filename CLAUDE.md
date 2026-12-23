# Mini E-commerce Checkout

A full-stack e-commerce application where users browse products,
manage a shopping cart and place orders.

Priority: simple, correct, readable and maintainable code.

## Stack
- frontend/: React, Vite, TypeScript, Tailwind CSS, React Router
- backend/: Node.js, Express, TypeScript, Prisma, Zod
- Database: PostgreSQL via Docker Compose
- Tests: Vitest, Supertest (API), React Testing Library (UI)

## Backend structure
- routes -> controllers -> services -> Prisma
- Controllers only handle HTTP. Business logic lives in services.
- One central error handler with a consistent JSON error format.

## Frontend structure
- Folders: pages, components, api, context, types
- Cart lives in React Context and is saved to localStorage.
- Handle loading, error and empty states.

## Business rules
- Store money as integer cents. Never use floats.
- The client sends only productId and quantity, never prices.
- The server reads prices from the database and calculates totals.
- order_items stores the product name and unit price at purchase time.
- Create the order, its items and the stock update in one transaction.
- Decrease stock with a conditional update (stock >= quantity), so
  concurrent purchases cannot oversell.
- Order statuses: PENDING, CONFIRMED, CANCELLED. New orders are PENDING.

## Code rules
- TypeScript strict mode. No `any`.
- Validate all API input with Zod.
- Small functions, clear names. Comments explain why, not what.
- No abstraction until it is needed twice.
- No new dependency without asking me.
- Do not add auth, payments or an admin panel.

## Workflow
- Finish and test one step before starting the next.
- Run tests, type check and lint before saying a step is done.
- Never commit .env. Keep .env.example updated.
- I use Windows PowerShell. Give commands that work there.
- Explain important decisions to me in Georgian.
- Code, comments, commits and README are in English.