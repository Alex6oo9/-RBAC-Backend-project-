/**
 * Test data fixtures
 */

export const testUsers = {
  owner: {
    email: 'owner@test.com',
    password: 'password123',
    full_name: 'Test Owner',
  },
  manager: {
    email: 'manager@test.com',
    password: 'password123',
    full_name: 'Test Manager',
  },
  sales: {
    email: 'sales@test.com',
    password: 'password123',
    full_name: 'Test Sales',
  },
  employee: {
    email: 'employee@test.com',
    password: 'password123',
    full_name: 'Test Employee',
  },
};

export const testRoles = {
  manager: {
    name: 'Manager',
    description: 'Manager role with full access',
  },
  sales: {
    name: 'Sales Representative',
    description: 'Sales role with limited access',
  },
  support: {
    name: 'Customer Support',
    description: 'Support role',
  },
};

// Permission keys from specification
export const permissionKeys = {
  // Cars
  carsRead: 'cars.read',
  carsCreate: 'cars.create',
  carsUpdate: 'cars.update',
  carsDelete: 'cars.delete',
  carsPublish: 'cars.publish',

  // Rentals
  rentalsRead: 'rentals.read',
  rentalsCreate: 'rentals.create',
  rentalsUpdateStatus: 'rentals.update_status',
  rentalsCancel: 'rentals.cancel',

  // Purchases
  purchasesRead: 'purchases.read',
  purchasesCreate: 'purchases.create',
  purchasesRefund: 'purchases.refund',

  // Customers
  customersRead: 'customers.read',
  customersUpdate: 'customers.update',

  // Employees & RBAC
  employeesRead: 'employees.read',
  employeesCreate: 'employees.create',
  employeesUpdate: 'employees.update',
  employeesDisable: 'employees.disable',
  rolesManage: 'roles.manage',
  permissionsAssign: 'permissions.assign',
};

export const allPermissionKeys = Object.values(permissionKeys);
