'use strict';

require('dotenv').config();

const { setupGlobalErrorHandlers } = require('./src/services/errorHandler');
const { APP_NAME } = require('./src/shared/constants');

setupGlobalErrorHandlers();

if (!process.env.MESH_API_KEY || process.env.MESH_API_KEY === 'rsk_your_key_here') {
  console.warn(`[${APP_NAME}] Warning: MESH_API_KEY is not set. Copy .env.example to .env and add your key.`);
}

require('./src/main/main');
