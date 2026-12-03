const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const session = require('express-session');
const mysql = require('mysql2');
const MySQLStore = require('express-mysql-session')(session);
const createApp = require('./app');
const services = require('./services');
const VERSION = 'BETA 1.3.2 seperate api update';
const service = process.argv[2] || 'all';
if (service !== 'all' && service !== 'web' && !Object.hasOwn(services, service)) {
  throw new Error(`Unknown service: ${service}. Choose all, web, or ${Object.keys(services).join(', ')}.`);
}

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('Set SESSION_SECRET in .env to a random value of at least 32 characters.');
}

const port = process.env.PORT || (services[service] ? services[service].port : 3000);
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'electronics_repair_pos',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
};
const connectionPool = mysql.createPool(dbConfig);
const sessionStore = new MySQLStore({
  clearExpired: service === 'all' || service === 'web',
  checkExpirationInterval: 1000 * 60 * 60,
}, connectionPool);

const sessionMiddleware = session({
  secret: sessionSecret,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    secure: false,
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 1000 * 60 * 60 * 24,
  },
});

const app = createApp({ service, pool: connectionPool.promise(), sessionMiddleware });
sessionStore.onReady()
  .then(() => {
    const onListening = () => {
      console.log(`poscom v${VERSION}`);
      console.log(`${service} SERVER IS RUNNING ON PORT: ${port}`);
    };
    if (service === 'all') {
      app.listen(port, onListening);
    } else {
      app.listen(port, '127.0.0.1', onListening);
    }
  })
  .catch((error) => {
    console.error('Failed to initialize MySQL session store:', error);
    process.exitCode = 1;
  });
