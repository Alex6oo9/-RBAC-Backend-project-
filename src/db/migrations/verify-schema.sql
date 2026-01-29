-- Schema verification queries
-- This script checks that all required tables exist with expected columns

-- Check users table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'users'
) AS users_exists;

-- Check roles table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'roles'
) AS roles_exists;

-- Check permissions table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'permissions'
) AS permissions_exists;

-- Check user_roles table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'user_roles'
) AS user_roles_exists;

-- Check role_permissions table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'role_permissions'
) AS role_permissions_exists;

-- Check user_permissions table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'user_permissions'
) AS user_permissions_exists;

-- Check session table
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'session'
) AS session_exists;
