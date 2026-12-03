'use strict';

const path = require('path');
const services = require('./services');

module.exports = {
  apps: ['web', ...Object.keys(services)].map((service) => ({
    name: `pos-${service}`,
    script: path.join(__dirname, 'main.js'),
    cwd: __dirname,
    args: [service],
  })),
};
