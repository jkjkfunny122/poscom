'use strict';

const express = require('express');
const routeModules = [
  require('./auth'),
  require('./dashboard'),
  require('./inventory'),
  require('./sales'),
  require('./expenses'),
  require('./repairs'),
  require('./warranties'),
  require('./customers'),
  require('./staff'),
];

module.exports = (dependencies) => {
  const router = express.Router();
  routeModules.forEach((createRouter) => router.use(createRouter(dependencies)));
  return router;
};
