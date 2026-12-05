import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectToDatabase } from './db/client.js';
import { seedIfEmpty } from './db/seed.js';

async function startServer() {
  const db = await connectToDatabase();
  if (db) {
    await seedIfEmpty(db);
    console.log(`Connected to MongoDB Atlas database "${db.databaseName}".`);
  } else {
    console.warn(
      'MongoDB Atlas not connected; API running with local JSON fallback for read endpoints.',
    );
  }

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`SSS Masala API server listening at http://localhost:${env.port}`);
  });
}

startServer();
