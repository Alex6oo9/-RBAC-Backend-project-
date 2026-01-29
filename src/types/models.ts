// Database model interfaces
// Note: All IDs are UUIDs (strings) in the actual database

export interface User {
  id: string; // UUID
  email: string;
  full_name: string;
  is_active: boolean;
  is_owner: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface UserWithPassword extends User {
  password_hash: string;
}

export interface Role {
  id: string; // UUID
  name: string;
  description: string | null;
  is_active: boolean;
  created_by: string; // UUID
  created_at: Date;
  updated_at: Date;
}

export interface Permission {
  id: string; // UUID
  key: string; // Column name in database is 'key' not 'permission_key'
  description: string | null;
  is_active: boolean;
  created_at: Date;
  // Note: No updated_at in actual schema
}

export interface UserRole {
  id: string; // UUID
  user_id: string; // UUID
  role_id: string; // UUID
  assigned_by: string; // UUID
  assigned_at: Date;
  // Note: No revoked_by in actual schema
  revoked_at: Date | null;
}

export interface RolePermission {
  id: string; // UUID
  role_id: string; // UUID
  permission_id: string; // UUID
  granted_by: string; // UUID - actual column name is 'granted_by' not 'assigned_by'
  granted_at: Date; // actual column name is 'granted_at' not 'assigned_at'
  revoked_at: Date | null;
}

export interface UserPermission {
  id: string; // UUID
  user_id: string; // UUID
  permission_id: string; // UUID
  effect: 'grant' | 'deny';
  assigned_by: string; // UUID
  assigned_at: Date;
  revoked_at: Date | null;
}

// Composite types for API responses
export interface UserWithRoles extends User {
  roles: string[];
}

export interface RoleWithPermissions extends Role {
  permission_count?: number;
  permissions?: string[];
}

export interface UserAuthResponse extends User {
  permissions: string[];
  roles: string[];
}
