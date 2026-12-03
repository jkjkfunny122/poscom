'use strict';

const express = require('express');
const services = require('../services');

module.exports = (dependencies, service = 'all') => {
  const router = express.Router();
  const selected = service === 'all' ? Object.values(services) : [services[service]];
  if (selected.some((entry) => !entry)) {
    throw new Error(`Unknown API service: ${service}`);
  }
  selected.forEach(({ route }) => {
    const createRouter = require(`./${route}`);
    router.use(createRouter(dependencies));
  });
  return router;
};
