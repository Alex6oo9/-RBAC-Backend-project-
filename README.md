# RBAC Backend - Car Showroom Management System

A production-ready Role-Based Access Control (RBAC) backend built with Test-Driven Development (TDD).

## Features

- **Role-Based Access Control**: 5-rule permission evaluation system
  - Owner bypass
  - Deny overrides (always wins)
  - Grant overrides
  - Role-based permissions
  - Default deny
- **Authentication**: Passport.js Local Strategy with PostgreSQL sessions
- **Security**: Helmet, CORS, rate limiting, bcrypt password hashing
- **Validation**: Zod schemas for request validation
- **Testing**: Comprehensive test coverage with Vitest (unit + integration tests)
- **Logging**: Pino structured logging

## Tech Stack

- **Runtime**: Node.js + TypeScript (strict mode)
- **Framework**: Express
- **Database**: PostgreSQL (raw SQL via `pg` library)
- **Authentication**: Passport.js + PostgreSQL sessions
- **Testing**: Vitest
- **Validation**: Zod
- **Security**: Helmet + CORS + express-rate-limit
- **Logging**: Pino

## Prerequisites

- Node.js (LTS version)
- PostgreSQL database
- Database schema already created (see `Users_Permissions.md`)

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables:
```bash
cp .env.example .env
```

Edit `.env` and set:
- `DATABASE_URL`: PostgreSQL connection string
- `SESSION_SECRET`: 32+ character random string
- `CORS_ORIGIN`: Frontend URL
- `PORT`: Server port (default: 5000)

3. Verify database schema:
```bash
npm run verify:schema
```

4. Seed permissions:
```bash
npm run seed:permissions
```

5. (Optional) Seed demo data:
```bash
npm run seed:demo
```

## Running the Server

### Development
```bash
npm run dev
```

### Production
```bash
npm run build
npm start
```

## Testing

### Automated Tests

Run all tests:
```bash
npm test
```

Unit tests only:
```bash
npm run test:unit
```

Integration tests only:
```bash
npm run test:integration
```

Coverage report:
```bash
npm run test:coverage
```

### API Testing with Postman

For manual API testing, import `RBAC_API_Postman_Collection.json` into Postman:

1. Open Postman
2. Click **Import** → **Upload Files**
3. Select `RBAC_API_Postman_Collection.json`
4. Run the collection to test all endpoints

See `POSTMAN_TEST_GUIDE.md` for detailed testing instructions.

## API Endpoints

### Authentication

- `POST /auth/login` - Login with email and password
- `POST /auth/logout` - Logout (destroy session)
- `GET /auth/me` - Get current user with permissions and roles

### Admin - Permissions

- `GET /admin/permissions` - List all permissions (requires: `roles.manage`)

### Admin - Roles

- `POST /admin/roles` - Create role (requires: `roles.manage`)
- `GET /admin/roles` - List roles (requires: `roles.manage`)
- `GET /admin/roles/:roleId/permissions` - Get role permissions (requires: `roles.manage`)
- `POST /admin/roles/:roleId/permissions` - Set role permissions (requires: `permissions.assign` OR `roles.manage`)

### Admin - Users

- `POST /admin/users` - Create user (requires: `employees.create`)
- `GET /admin/users` - List users (requires: `employees.read`)
- `PATCH /admin/users/:userId` - Update user (requires: `employees.update`)
- `POST /admin/users/:userId/roles` - Assign role (requires: `roles.manage`)
- `DELETE /admin/users/:userId/roles/:roleId` - Revoke role (requires: `roles.manage`)
- `POST /admin/users/:userId/permissions` - Add permission override (requires: `permissions.assign` OR `roles.manage`)
- `DELETE /admin/users/:userId/permissions/:permKey` - Revoke permission override (requires: `permissions.assign` OR `roles.manage`)

## Permission Keys

### Cars
- `cars.read` - View car inventory
- `cars.create` - Add new cars
- `cars.update` - Update car details
- `cars.delete` - Delete cars
- `cars.publish` - Publish cars for sale/rent

### Rentals
- `rentals.read` - View rentals
- `rentals.create` - Create rentals
- `rentals.update_status` - Update rental status
- `rentals.cancel` - Cancel rentals

### Purchases
- `purchases.read` - View purchases
- `purchases.create` - Create purchases
- `purchases.refund` - Process refunds

### Customers
- `customers.read` - View customers
- `customers.update` - Update customer info

### Employees & RBAC
- `employees.read` - View employees
- `employees.create` - Create employees
- `employees.update` - Update employees
- `employees.disable` - Disable employees
- `roles.manage` - Manage roles
- `permissions.assign` - Assign permissions

## Demo Credentials

After running `npm run seed:demo`:

- **Owner**: owner@example.com / owner123
- **Manager**: manager@example.com / manager123
- **Sales**: sales@example.com / sales123

## Project Structure

```
src/
├── server.ts                 # Entry point
├── app.ts                    # Express app factory
├── config/
│   └── env.ts                # Environment validation
├── db/
│   ├── pool.ts               # PostgreSQL pool
│   ├── migrations/           # Schema verification
│   ├── seeds/                # Data seeding scripts
│   └── repositories/         # Database access layer
├── auth/
│   ├── passport.ts           # Passport configuration
│   ├── session.ts            # Session configuration
│   └── middleware.ts         # Auth middleware
├── rbac/
│   ├── service.ts            # RBAC business logic
│   └── middleware.ts         # Permission enforcement
├── validation/
│   └── schemas.ts            # Zod validation schemas
├── routes/                   # API route handlers
├── middleware/               # Express middleware
├── types/                    # TypeScript types
└── utils/                    # Utilities (logger, etc.)

tests/
├── setup.ts                  # Global test setup
├── helpers/                  # Test utilities
├── unit/                     # Unit tests
└── integration/              # Integration tests
```

## Security Features

- Password hashing with bcrypt (10 rounds)
- HttpOnly session cookies
- CORS restricted to configured origin
- Rate limiting (10 login attempts per 15 min)
- Helmet security headers
- Input validation with Zod
- Parameterized SQL queries (no SQL injection)
- Session stored in PostgreSQL (not memory)
- Inactive users blocked automatically

## Development

Built using Test-Driven Development (TDD):
1. Write failing tests
2. Implement code to pass tests
3. Refactor
4. Repeat

All critical paths have comprehensive test coverage.

## License

ISC
