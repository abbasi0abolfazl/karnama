import {createServer} from 'node:http';
import {loadConfig} from './src/config.js';
import {openDatabase} from './src/db/database.js';
import {createApp} from './src/app.js';
import {startScheduler} from './src/reminders/scheduler.js';

const config = loadConfig();
const db = openDatabase(config.dbPath);
const app = createApp({db, config});
const scheduler = startScheduler(db, config);

const server = createServer((req, res) => {
  app(req, res).catch(() => {
    if (!res.headersSent) {
      res.writeHead(500, {'Content-Type': 'application/json', 'Cache-Control': 'no-store'});
      res.end(JSON.stringify({error: 'internal_error'}));
    }
  });
});

server.listen(config.port, config.bind, () => {
  console.log(`Karnama self-hosted server listening on http://${config.bind}:${config.port}`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    scheduler.stop();
    server.close(() => { db.close(); process.exit(0); });
  });
}
