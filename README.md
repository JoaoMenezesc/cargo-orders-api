# Cargo Orders API

[![CI](https://github.com/JoaoMenezesc/cargo-orders-api/actions/workflows/ci.yml/badge.svg)](https://github.com/JoaoMenezesc/cargo-orders-api/actions/workflows/ci.yml)

REST API for freight orders: a load leaves an origin, goes to a destination, and every status change is kept as tracking history. Built with NestJS, Prisma and PostgreSQL, tested with Jest, packaged with Docker and checked by GitHub Actions on every push.

I built a cargo tracking portal at work, and that code is private. This repository rebuilds the core of that problem in the open so the code can be read.

## Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js 24, TypeScript in strict mode |
| Framework | NestJS 12 |
| Database | PostgreSQL 17 with Prisma 7 (driver adapter `@prisma/adapter-pg`) |
| Validation | Zod 4, plugged into Nest's `StandardSchemaValidationPipe` |
| Docs | OpenAPI and Swagger UI with `@nestjs/swagger`, built from the Zod schemas |
| Tests | Jest (unit), Jest + Supertest against a real PostgreSQL (e2e) |
| Packaging | Multi-stage Dockerfile, Docker Compose |
| CI | GitHub Actions: format, lint, types, unit tests with coverage, e2e, image build |

## Running it

### Everything in Docker

```bash
docker compose up -d --build --wait
curl localhost:3000/health
```

Swagger UI is at http://localhost:3000/docs.

Compose starts PostgreSQL, runs the migrations in a one-off `migrate` container and only then starts the API. `--wait` returns when the API healthcheck passes. If port 3000 or 5433 is taken on your machine, set `API_PORT` or `DB_PORT` in `.env`.

### API on your machine, database in Docker

```bash
cp .env.example .env
npm install              # also generates the Prisma client
docker compose up -d db
npm run db:deploy        # applies the migrations
npm run start:dev
```

## Tests

```bash
npm test                 # unit tests, no database needed
npm run test:e2e         # needs `docker compose up -d db`
npm run test:cov         # unit tests with coverage report
```

The e2e suite boots the real Nest app and talks to it over HTTP. It uses its own database, `cargo_orders_test` (created by `docker/postgres-init.sql`), applies the migrations before the first test and empties the tables before each one. It refuses to run if the database name does not end in `_test`.

## API

Business routes live under `/v1`. Swagger UI is at `/docs` and the OpenAPI document at `/docs/openapi.json`.

| Method | Route | What it does |
| --- | --- | --- |
| `GET` | `/health` | 200 when the database answers, 503 when it does not |
| `POST` | `/v1/orders` | Creates an order in `CREATED` |
| `GET` | `/v1/orders?status=&limit=&cursor=` | Lists orders, newest first, with cursor pagination |
| `GET` | `/v1/orders/:id` | One order with its full history |
| `POST` | `/v1/orders/:id/status` | Moves the order to another status, with an optional note |

```bash
curl -X POST localhost:3000/v1/orders \
  -H 'content-type: application/json' \
  -d '{"customerName":"Acme Steel","origin":"Aracaju/SE","destination":"Salvador/BA","weightKg":27500}'

curl -X POST localhost:3000/v1/orders/<id>/status \
  -H 'content-type: application/json' \
  -d '{"status":"SCHEDULED","note":"Pickup tomorrow at 06:00"}'
```

### Status flow

```
CREATED ──► SCHEDULED ──► IN_TRANSIT ──► DELIVERED
   │            │
   └────────────┴──► CANCELED
```

Any other move answers `409 Conflict`. A load that already left the yard cannot be canceled through the API; in real operations that becomes a return trip, which is a new order.

### Errors

Every error, including validation, uses the RFC 9457 format (`application/problem+json`):

```json
{
  "type": "/problems/invalid-status-transition",
  "title": "Invalid status transition",
  "status": 409,
  "detail": "An order cannot go from CREATED to DELIVERED.",
  "instance": "/v1/orders/6f1c8a52-3b0e-4d47-9c1a-2e5b7d9f0a13/status"
}
```

Validation errors add an `errors` array with one message per invalid field. Stack traces go to the log and never to the client.

## Design decisions

### Two operators, one order

If two people press "scheduled" at the same moment, both requests read `CREATED` and both think the change is valid. The update is a compare-and-set (`UPDATE ... WHERE id = $1 AND status = <status read>`): PostgreSQL locks the row, the second update finds a different status and changes nothing, and the API answers 409. An e2e test fires 10 requests at once and checks that exactly one succeeds and that the history has exactly one new row. I chose this over `SELECT ... FOR UPDATE` because the check and the write happen in the same statement, so there is no read to lock first.

### The state machine is a table

`ALLOWED_TRANSITIONS` in `src/orders/order-status.ts` is a plain object, so the rules fit on one screen and the unit tests can walk every pair.

### Keyset pagination instead of offset

`OFFSET 10000` makes PostgreSQL read and throw away 10,000 rows, and an order inserted between two pages shifts everything by one. The cursor is the `(createdAt, id)` of the last row, base64url encoded, and the composite index `(createdAt, id)` serves the query. The `id` breaks ties between orders created in the same millisecond.

### Domain errors don't know about HTTP

The service throws `OrderNotFoundError` or `InvalidStatusTransitionError`. `ProblemDetailsFilter` is the only place that maps them to status codes.

### Docs come from the validation schemas

`@nestjs/swagger` reads the same Zod schemas the controllers validate with, so a new rule on a request field shows up in `/docs` without a second DTO class. Responses are not validated at runtime. Their schemas in `src/orders/order.responses.ts` exist only for the docs, and an e2e test parses real answers with them to catch drift.

### The repository is an abstract class

`OrdersService` depends on `OrdersRepository`, which Nest also uses as the injection token. Production binds it to the Prisma version; the unit tests use an in-memory version and run in about a second with no database. The e2e tests cover the Prisma version.

### History is append-only

`OrderStatusChange` rows are never updated, so the tracking screen and an audit read the same data.

### Small runtime image

The build stage installs everything, generates the Prisma client and compiles. The runtime stage installs production dependencies only, without the Prisma CLI and TypeScript (which npm pulls in as optional peers of `@prisma/client`), and runs as the `node` user. Migrations run from the build stage in a separate container, so the runtime image has no CLI.

## Project layout

```
src/
  orders/        controller, service, state machine, schemas, Prisma repository
  orders/testing in-memory repository for unit tests (not in the build)
  common/        RFC 9457 error filter and its docs decorator
  config/        environment validated with Zod at startup
  health/        /health
  prisma/        PrismaService (one connection pool for the app)
test/            e2e tests and their setup
prisma/          schema and migrations
```

## Next steps

- [x] OpenAPI docs at `/docs`
- [ ] Sign-in with JWT and roles (admin, operator, customer)
- [ ] Notify the customer on each status change through a BullMQ queue on Redis
- [ ] Live tracking with Server-Sent Events
- [ ] Deploy to AWS from GitHub Actions
- [ ] Structured logs with pino and a request id
- [ ] Rate limiting and security headers

## License

MIT
