# Car Showroom Backend Demo — User Management (RBAC) + Passport.js Sessions (No Prisma)

Goal: Give this file to Claude Code to implement a working **demo backend** for a dashboard that manages **Owner/Admin, roles, employees, permissions**, using **PostgreSQL + raw SQL (`pg`)** and **Passport.js session-based authentication**.  
Scope: User management only (no cars/rentals yet).

---

## 1) Locked Decisions (Demo Stack)

- Runtime: Node.js (LTS)
- Framework: Express
- Database: PostgreSQL
- DB Access: `pg` (raw SQL)
- Authentication: Passport.js Local Strategy + server-side sessions
- Session Store: Postgres-backed sessions (NOT MemoryStore)
- Validation: Zod (or Joi, but use Zod for this demo)
- Security: Helmet + CORS + express-rate-limit
- Logging: pino + pino-http
- Config: dotenv

---

## 2) Required Packages (Install)

### Production dependencies
- `express`
- `pg`
- `passport`
- `passport-local`
- `express-session`
- `connect-pg-simple`
- `bcrypt`
- `zod`
- `helmet`
- `cors`
- `express-rate-limit`
- `pino`
- `pino-http`
- `dotenv`
- `compression` (optional but common)

### Dev dependencies (optional but recommended)
- `nodemon` (or `tsx` if using TypeScript)
- `typescript` + `@types/*` if using TS:
  - `@types/express`, `@types/express-session`, `@types/passport`, `@types/passport-local`, `@types/node`

Notes:
- Passport and passport-local are stable and widely used for session auth.
- Use `connect-pg-simple` to store sessions in PostgreSQL.

---

## 3) Environment Variables (.env)

- `DATABASE_URL=postgresql://user:pass@host:5432/dbname`
- `SESSION_SECRET=<long-random-secret>` (32+ chars)
- `CORS_ORIGIN=http://localhost:5173` (frontend origin)
- `NODE_ENV=development|production`
- `PORT=5000`

Cookie settings:
- `SESSION_COOKIE_NAME=sid`
- `SESSION_COOKIE_SECURE=false` (true in production HTTPS)
- `SESSION_COOKIE_MAXAGE_MS=604800000` (7 days)

---

## 4) Database Schema (Already Created)

Tables:
- `users`
- `roles`
- `permissions`
- `user_roles`
- `role_permissions`
- `user_permissions`

Authorization rules:
1. If `users.is_owner=true` → allow everything
2. Else, if active `user_permissions` has `deny` for permission → deny
3. Else, if active `user_permissions` has `grant` OR role grants → allow
4. Else deny

“Active” means:
- Join row `revoked_at IS NULL`
- Entity row is enabled: `users.is_active=true`, `roles.is_active=true`, `permissions.is_active=true`

---

## 5) Permission Keys (Flat List for MVP)

Seed at least these keys:

Cars (for future):
- `cars.read`, `cars.create`, `cars.update`, `cars.delete`, `cars.publish`

Rentals (for future):
- `rentals.read`, `rentals.create`, `rentals.update_status`, `rentals.cancel`

Purchases (for future):
- `purchases.read`, `purchases.create`, `purchases.refund`

Customers (optional):
- `customers.read`, `customers.update`

RBAC:
- `employees.read`, `employees.create`, `employees.update`, `employees.disable`
- `roles.manage`
- `permissions.assign`

---

## 6) Authentication Design (Passport.js Sessions)

### 6.1 Local Strategy
- Login via `email + password`
- Password stored as `bcrypt` hash in `users.password_hash`

### 6.2 Sessions (express-session)
- Store sessions in PostgreSQL via `connect-pg-simple`
- Cookie:
  - `httpOnly: true`
  - `sameSite: "lax"`
  - `secure: true` in production
  - `maxAge` from env

### 6.3 serialize/deserialize
- `serializeUser`: store only `user.id`
- `deserializeUser`: fetch user by id from DB, attach:
  - `id`, `email`, `full_name`, `is_owner`, `is_active`

Block access if:
- session exists but `is_active=false`

Update:
- `users.last_login_at` on successful login

---

## 7) Database Access Layer (No ORM)

Implement a small `db` module using `pg`:
- Use a single `Pool` with `DATABASE_URL`
- All queries parameterized (no string concatenation)
- Provide helper: `query(text, params)` and `withTransaction(cb)`

Also implement repository functions:
- `findUserByEmail(email)`
- `findUserById(id)`
- `listUsers()`
- `createUser({email,password_hash,full_name,is_owner,is_active})`
- `setUserActive(userId, isActive)`
- `createRole({name,description,createdBy})`
- `listRoles()`
- `setRolePermissions(roleId, permissionKeys[], actorUserId)` (replace set using revoke/grant)
- `assignRoleToUser(userId, roleId, actorUserId)`
- `revokeRoleFromUser(userId, roleId, actorUserId)` (set revoked_at)
- `setUserPermissionOverride(userId, permissionKey, effect, actorUserId)` (grant/deny)
- `revokeUserPermissionOverride(userId, permissionKey, actorUserId)`

Important:
- Use transactions for “replace permission set” operations.

---

## 8) Middleware Requirements

### 8.1 `requireAuth`
- If not authenticated → 401
- If authenticated but `req.user.is_active=false` → 403

### 8.2 `requirePermission(permissionKey)`
Evaluation:
1. if `req.user.is_owner` → allow
2. check active `user_permissions` for this user + permission:
   - if effect=deny → deny
   - if effect=grant → allow
3. check role-based permissions:
   - user_roles active + role_permissions active + permissions active
4. else deny

Return 403 on deny.

Implement `getEffectivePermissions(userId)` for:
- `/auth/me`
- dashboard UI “My Access” page

---

## 9) REST API (User Management Dashboard)

All `/admin/*` routes require auth and appropriate permissions.

### 9.1 Auth routes
- `POST /auth/login`
  - body: `{ email, password }`
  - response: `{ user, permissions: string[] }`
- `POST /auth/logout`
- `GET /auth/me`
  - response: `{ user, roles: string[], permissions: string[] }`

### 9.2 Permissions
- `GET /admin/permissions`
  - permission: `roles.manage` OR owner
  - returns list of all permission keys

### 9.3 Roles
- `POST /admin/roles`
  - permission: `roles.manage`
  - body: `{ name, description? }`
- `GET /admin/roles`
  - permission: `roles.manage`
- `GET /admin/roles/:roleId/permissions`
  - permission: `roles.manage`
- `POST /admin/roles/:roleId/permissions`
  - permission: `permissions.assign` OR `roles.manage`
  - body: `{ permissionKeys: string[] }`
  - behavior: replace set:
    - revoke missing (set revoked_at)
    - grant new (insert)
    - keep existing active unchanged

### 9.4 Employees (Users)
- `POST /admin/users`
  - permission: `employees.create`
  - body: `{ email, password, fullName?, roleIds?: string[] }`
- `GET /admin/users`
  - permission: `employees.read`
  - returns users + their active roles
- `PATCH /admin/users/:userId`
  - permission: `employees.update`
  - body: `{ fullName?, isActive? }`
- `POST /admin/users/:userId/roles`
  - permission: `roles.manage`
  - body: `{ roleId }`
- `DELETE /admin/users/:userId/roles/:roleId`
  - permission: `roles.manage`
  - behavior: set revoked_at

### 9.5 Per-user permission overrides (manual)
- `POST /admin/users/:userId/permissions`
  - permission: `permissions.assign` OR `roles.manage`
  - body: `{ permissionKey, effect: "grant"|"deny" }`
- `DELETE /admin/users/:userId/permissions/:permissionKey`
  - permission: `permissions.assign` OR `roles.manage`
  - behavior: set revoked_at

---

## 10) Validation Rules (Zod)

Create schemas for:
- login body
- create user body (email format, password min length)
- create role body
- set role permissions body (array of strings)
- assign role body
- user override body (permissionKey + effect)

Reject unknown fields (strict mode) for admin endpoints.

---

## 11) Security Requirements (Demo Should Still Be Safe)

- Helmet enabled
- CORS restricted to `CORS_ORIGIN`
- Rate limit:
  - `/auth/login` stricter (e.g., 10 per 15 min per IP)
  - general API limiter (e.g., 100 per 15 min)
- Password hashing:
  - bcrypt cost factor ~10–12 for demo
- Never return `password_hash` to clients
- All DB queries parameterized
- Log auth events (login success/fail) without logging passwords

---

## 12) Folder Structure (Suggested)

- `src/`
  - `app.ts` / `server.ts`
  - `db/`
    - `pool.ts`
    - `repositories/`
      - `users.repo.ts`
      - `roles.repo.ts`
      - `permissions.repo.ts`
      - `rbac.repo.ts`
  - `auth/`
    - `passport.ts` (local strategy)
    - `session.ts` (session config)
    - `middleware.ts` (requireAuth)
  - `rbac/`
    - `permissions.ts` (requirePermission)
    - `service.ts` (getEffectivePermissions)
  - `routes/`
    - `auth.routes.ts`
    - `admin.users.routes.ts`
    - `admin.roles.routes.ts`
    - `admin.permissions.routes.ts`
  - `middleware/`
    - `errorHandler.ts`
    - `validate.ts`
    - `rateLimit.ts`
    - `cors.ts`
    - `helmet.ts`

---

## 13) Demo: What to Show Your Team

### Clickable dashboard demo goal
1. Owner logs in
2. Owner creates role “Manager”
3. Owner assigns permissions to “Manager”
4. Owner creates employee user and assigns Manager role
5. Employee logs in and can access allowed routes; forbidden routes return 403
6. Owner adds a user-level `deny` override and demonstrates deny > role grants

### “My Access” endpoint demo
- `/auth/me` returns roles + effective permissions for logged-in user

---

## 14) Acceptance Criteria

Claude Code implementation is complete when:
- Sessions persist in Postgres, not memory
- Owner can create employees, roles, and assign permissions
- Effective permissions are correctly enforced on routes (403 when missing)
- Deny overrides work (deny always wins)
- `/auth/me` shows roles + effective permissions for the logged-in account
- Seed script or instructions exist to create owner + permissions + demo roles/users

---
