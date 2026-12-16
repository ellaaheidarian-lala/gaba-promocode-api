# GABA Promo Code API

REST API for creating, listing, retrieving and activating promotional codes. Node.js 22, TypeScript, NestJS, Prisma, PostgreSQL 16.

## Run locally

Requirements: Node.js 22+, npm, Docker with Compose (or an existing PostgreSQL database).

```sh
cp .env.example .env
docker compose up -d --wait
npm install
npm run db:migrate
npm run build
node --env-file=.env dist/main.js
```

Open http://localhost:3000/docs for interactive Swagger documentation. Database credentials in the example are for local development only.

## API

| Method | Path | Purpose |
|---|---|---|
| POST | /promo-codes | Create a promo code |
| GET | /promo-codes?page=1&limit=20 | List codes (max 100 per page) |
| GET | /promo-codes/:code | Retrieve a code |
| POST | /promo-codes/:code/activate | Activate once per email |

The brief explicitly lists create, view and list, despite using the term CRUD. Update and delete are deliberately omitted: changing limits or removing codes with existing activations would need business rules. No authentication, frontend or deployment is included.

```sh
curl -X POST http://localhost:3000/promo-codes -H 'Content-Type: application/json' -d '{"code":"WELCOME20","discount":20,"activationLimit":2,"expiresAt":"2030-01-01T00:00:00Z"}'
curl -X POST http://localhost:3000/promo-codes/WELCOME20/activate -H 'Content-Type: application/json' -d '{"email":"alice@example.com"}'
curl http://localhost:3000/promo-codes/WELCOME20
```

Creation and activation return 201; reads return 200. Validation errors return 400, missing code 404, duplicate code, duplicate activation, expiry or exhausted capacity 409. Errors use code and message. Transient database contention can return 503; retrying never grants a second activation to the same email.

## Design decisions

- Codes are trimmed and uppercased; emails trimmed and lowercased as an explicit product identity policy. Discounts are whole percentages from 1 to 100. Activation limits are positive integers. Expiry is an ISO 8601 timestamp with timezone; the database clock decides activation eligibility.
- An activation transaction locks the specific promo row (SELECT ... FOR UPDATE). It checks duplicate email, conditionally increments the counter only if capacity and expiry permit, and inserts the activation. Any failed insertion rolls back the increment. Other promo codes can proceed independently.
- PostgreSQL enforces a composite unique constraint on (promoCodeId,email) and checks that the counter stays within the limit. The row lock serializes competing requests across application instances; no in-memory mutex is involved. The counter and activation record are updated in the same transaction. No network calls occur inside it.
- Listing uses stable ordering and validated pagination. Input validation rejects unknown fields. Redis and queues are not needed for correctness here.
- This is a standalone exercise, not a production-ready public service: real deployment would require authentication, abuse protection, observability and operational controls.

## Tests

Use a disposable local/test database, never production. After starting PostgreSQL and applying migrations:

```sh
set -a; . ./.env; set +a
npm test
```

Tests exercise real HTTP requests and PostgreSQL: creation, reading, pagination, input validation, duplicate codes, duplicate normalized emails, 20 simultaneous requests against a limit of 3, expiry and independent promo codes. Test data uses random codes and is cleaned up afterwards.

GitHub Actions runs the same integration suite against PostgreSQL. Check the Actions tab for the actual test results.
