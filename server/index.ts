import { createApp } from './app.js';
import { env } from './config/env.js';
import {
  closeDatabase,
  connectToDatabase,
  ensureDatabaseConnected,
} from './db/client.js';
import { seedIfEmpty } from './db/seed.js';

async function startServer() {
  const db = await connectToDatabase();
  if (db) {
    await seedIfEmpty(db);
    console.log(`Connected to MongoDB Atlas database "${db.databaseName}".`);
  } else {
    console.warn(
      'MongoDB Atlas not connected; API running with local JSON fallback for public catalog reads.',
    );
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`SSS Masala API server listening at http://localhost:${env.port}`);
  });

  // Periodically check Atlas health & reconnect quietly if dropped
  const healthTimer = setInterval(() => {
    void ensureDatabaseConnected();
  }, 30000);
  healthTimer.unref();

  const shutdown = () => {
    clearInterval(healthTimer);
    server.close(async () => {
      await closeDatabase();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer();
