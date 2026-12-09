'use strict';

const services = Object.freeze({
  auth: { port: 3001, route: 'auth' },
  dashboard: { port: 3002, route: 'dashboard' },
  inventory: { port: 3003, route: 'inventory' },
  finance: { port: 3004, route: 'expenses' },
  sales: { port: 3005, route: 'sales' },
  repairs: { port: 3006, route: 'repairs' },
  warranties: { port: 3007, route: 'warranties' },
  customers: { port: 3008, route: 'customers' },
  staff: { port: 3009, route: 'staff' },
  receipts: { port: 3010, route: 'receipts' },
});

module.exports = services;
