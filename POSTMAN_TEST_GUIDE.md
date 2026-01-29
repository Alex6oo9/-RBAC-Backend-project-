# Postman API Testing Guide

## Overview
This guide helps you test the RBAC Backend API using Postman with the provided collection.

## Prerequisites
1. **Postman installed** - Download from https://www.postman.com/downloads/
2. **API running** - Make sure the backend server is running on `http://localhost:5000`
3. **Database seeded** - Demo data should be in the database with test credentials

## Demo Credentials

Use these credentials for testing:

| User | Email | Password | Role | Permissions |
|------|-------|----------|------|-------------|
| Owner | `owner@example.com` | `owner123` | Admin | All permissions |
| Manager | `manager@example.com` | `manager123` | Manager | Management roles & users |
| Sales | `sales@example.com` | `sales123` | Sales | Limited read-only |

## Importing the Collection

### Step 1: Open Postman
1. Launch Postman application
2. Click on **Import** button (top-left area)

### Step 2: Import the Collection File
1. Click **Upload Files**
2. Navigate to and select: `RBAC_API_Postman_Collection.json`
3. Click **Import**

### Step 3: Set Up Environment Variables
The collection will automatically create variables for storing:
- `owner_cookie` - Session cookie for owner user
- `manager_cookie` - Session cookie for manager user
- `sales_cookie` - Session cookie for sales user
- `test_role_id` - ID of created test role
- `test_user_id` - ID of created test user

## Test Execution Order

### Step 1: Authentication Tests
Run these first to establish sessions and save cookies:

1. **1.1 Login as Owner** ✅
   - Creates owner session
   - Saves owner cookie automatically
   - Expected: 200 OK, user with all permissions

2. **1.2 Login as Manager** ✅
   - Creates manager session
   - Saves manager cookie automatically
   - Expected: 200 OK, manager role

3. **1.3 Login as Sales** ✅
   - Creates sales session
   - Saves sales cookie automatically
   - Expected: 200 OK, limited permissions

4. **1.4 Login with Invalid Password** ❌
   - Tests failed authentication
   - Expected: 401 Unauthorized

5. **1.5 Get Current User (/auth/me)** ✅
   - Fetches authenticated user profile
   - Expected: 200 OK, includes user, permissions, roles

6. **1.6 Logout** ✅
   - Ends session
   - Expected: 200 OK

### Step 2: Admin Roles Tests
Test role management functionality:

1. **2.1 Get All Roles** ✅
   - Lists all system roles
   - Expected: 200 OK, array of roles with permission counts

2. **2.2 Create Role** ✅
   - Creates new role "Test QA Role"
   - Automatically saves role ID for use in later tests
   - Expected: 201 Created

3. **2.3 Create Duplicate Role** ❌
   - Attempts to create role with same name
   - Tests error handling
   - Expected: 500 Internal Server Error (duplicate key)

4. **2.4 Set Role Permissions** ✅
   - Assigns 3 permissions to test role:
     - cars.read
     - cars.create
     - rentals.read
   - Expected: 200 OK

5. **2.5 Get Role Permissions** ✅
   - Retrieves permissions for role
   - Verifies all 3 permissions are present
   - Expected: 200 OK, array with 3 permission keys

### Step 3: Admin Permissions Tests
Test permission listing:

1. **3.1 List All Permissions** ✅
   - Lists all system permissions
   - Expected: 200 OK, array with 30+ permissions

2. **3.2 List Permissions as Manager (Denied)** ❌
   - Manager doesn't have `roles.manage` permission
   - Tests permission enforcement
   - Expected: 403 Forbidden

### Step 4: Admin Users Tests
Test user management:

1. **4.1 List All Users** ✅
   - Lists all users with their roles
   - Expected: 200 OK, array of users

2. **4.2 Create New User** ✅
   - Creates user: testuser@example.com
   - Automatically saves user ID
   - Expected: 201 Created

3. **4.3 Assign Role to User** ✅
   - Assigns test role to new user
   - Expected: 200 OK

4. **4.4 Grant Permission Override** ✅
   - Gives user explicit grant for `rentals.create`
   - Expected: 200 OK

5. **4.5 Deny Permission Override** ✅
   - Explicitly denies `customers.read` permission
   - Tests deny override (deny always wins)
   - Expected: 200 OK

6. **4.6 Update User Info** ✅
   - Updates user full name
   - Expected: 200 OK, updated name

### Step 5: Permission Enforcement Tests
Test authorization logic:

1. **5.1 Sales User Cannot Access Admin Roles** ❌
   - Sales user attempts to access admin/roles
   - Tests permission enforcement
   - Expected: 403 Forbidden

2. **5.2 Unauthenticated User Cannot Access Protected Routes** ❌
   - Tests without authentication cookie
   - Expected: 401 Unauthorized

## Test Results Summary

### Expected Passing Tests: ✅ (18)
- All authentication flows
- All role management operations
- All user management operations
- Getting authenticated user data
- Listing permissions (owner only)

### Expected Failing Tests: ❌ (4)
- Invalid password login → 401
- Duplicate role creation → 500
- Manager accessing permissions → 403
- Sales accessing admin roles → 403
- Unauthenticated access → 401

## Running Tests

### Option 1: Run All Tests (Recommended)
1. Select the **RBAC Backend API** collection
2. Click **Run** button (▶️ icon)
3. Select **Run RBAC Backend API**
4. Tests will execute in sequence
5. View results in the Collection Runner

### Option 2: Run Individual Folders
1. Expand a folder (e.g., "1. Authentication")
2. Click the **Run** button
3. Tests in that folder execute in order

### Option 3: Run Individual Requests
1. Click on a request
2. Click **Send** button
3. View response in the lower panel

## Key Features of This Collection

### ✨ Automatic Session Management
- Cookies are automatically captured from login responses
- Used in subsequent requests via `{{owner_cookie}}` variable
- Works across request sequences

### ✨ Built-in Assertions
- Each request has tests that validate:
  - HTTP status codes
  - Response structure
  - Data types
  - Content values
- Results show in green (✓) or red (✗)

### ✨ Variable Management
- Test role ID and user ID auto-captured
- Used in dependent requests
- Eliminates manual copy-pasting

### ✨ Full API Coverage
- 24 endpoints tested
- Happy paths verified
- Error cases tested
- Permission enforcement validated

## Troubleshooting

### "Invalid email or password" Response
- Verify credentials are correct
- Check if demo data is seeded
- Try running: `npm run seed:demo`

### "Cannot POST /admin/roles" (404)
- API may not be running
- Check: `npm run start`
- Verify port 5000 is correct

### Cookie Not Being Saved
- Check if response includes `set-cookie` header
- Look at response headers in Postman
- Try manual re-login and copy cookie

### Permission Denied (403) When Expected 200
- Verify you're using correct user cookie
- Owner should have all permissions
- Sales user has limited permissions

## Manual Testing Workflow

If you prefer to test manually:

1. **Login flow:**
   - POST `/auth/login` with credentials
   - Copy the `sid` cookie from response
   - Add to subsequent requests in Cookie header

2. **Create and manage data:**
   - Create a role
   - Assign permissions
   - Create a user
   - Assign role to user
   - Test permission checks

3. **Verify enforcement:**
   - Try accessing endpoints with different user roles
   - Verify 403 responses for unauthorized access
   - Verify 401 for unauthenticated requests

## API Endpoints Reference

### Authentication
- `POST /auth/login` - Login with email/password
- `GET /auth/me` - Get current user profile
- `POST /auth/logout` - Logout

### Admin Roles
- `GET /admin/roles` - List all roles
- `POST /admin/roles` - Create new role
- `GET /admin/roles/:roleId/permissions` - Get role permissions
- `POST /admin/roles/:roleId/permissions` - Set role permissions

### Admin Permissions
- `GET /admin/permissions` - List all permissions

### Admin Users
- `GET /admin/users` - List all users
- `POST /admin/users` - Create new user
- `PATCH /admin/users/:userId` - Update user
- `POST /admin/users/:userId/roles` - Assign role to user
- `DELETE /admin/users/:userId/roles/:roleId` - Revoke role from user
- `POST /admin/users/:userId/permissions` - Set permission override
- `DELETE /admin/users/:userId/permissions/:permissionKey` - Revoke permission override

## Performance Notes

- Each request should complete in < 200ms
- Total collection should run in < 30 seconds
- Database operations should be instant

## Success Criteria

### All Tests Pass When:
✅ All authentication endpoints work
✅ All CRUD operations succeed
✅ Permissions are properly enforced
✅ Permission overrides work (grant and deny)
✅ 403/401 errors returned appropriately
✅ Database updates reflect correctly
✅ Session cookies persist correctly

## Next Steps

After successful Postman testing:
1. Note any failing endpoints
2. Document specific error messages
3. Cross-reference with failing vitest tests
4. Fix API issues one by one
5. Re-run Postman collection to verify fixes

---

**Created:** January 2026
**Last Updated:** January 2026
**API Version:** 1.0.0
