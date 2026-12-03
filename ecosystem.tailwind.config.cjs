'use strict';

const path = require('path');
const cliPackage = require('@tailwindcss/cli/package.json');
const cliDirectory = path.dirname(require.resolve('@tailwindcss/cli/package.json'));

module.exports = {
  apps: [{
    name: 'pos-tailwind',
    cwd: __dirname,
    script: path.resolve(cliDirectory, cliPackage.bin.tailwindcss),
    interpreter: process.execPath,
    args: ['--input', 'asset/src/input.css', '--output', 'asset/css/output.css', '--watch=always'],
  }],
};
