import { MongoClient, type Db } from 'mongodb';
import { env } from '../config/env.js';

let client: MongoClient | null = null;
let database: Db | null = null;
let connectingPromise: Promise<Db | null> | null = null;
let lastConnectionError: string | null = null;
let lastConnectedAt: string | null = null;

/**
 * Establishes or reuses a pooled MongoDB Atlas connection using safe timeout and retry settings.
 */
export async function connectToDatabase(): Promise<Db | null> {
  if (database) return database;
  if (connectingPromise) return connectingPromise;

  if (!env.mongodbUri) {
    lastConnectionError = 'MONGODB_URI is not configured in .env.';
    return null;
  }

  connectingPromise = (async () => {
    try {
      const isServerless = Boolean(process.env.VERCEL);
      const nextClient = new MongoClient(env.mongodbUri, {
        maxPoolSize: isServerless ? 5 : 20,
        minPoolSize: isServerless ? 0 : 2,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 20000,
        connectTimeoutMS: 8000,
        retryWrites: true,
        w: 'majority',
      });

      nextClient.on('close', () => {
        if (client === nextClient) {
          client = null;
          database = null;
          lastConnectionError = 'MongoDB connection closed.';
        }
      });

      nextClient.on('error', (err) => {
        lastConnectionError = err.message;
      });

      await nextClient.connect();
      await nextClient.db('admin').command({ ping: 1 });

      client = nextClient;
      database = nextClient.db(env.mongodbDbName);
      lastConnectionError = null;
      lastConnectedAt = new Date().toISOString();
      return database;
    } catch (err) {
      lastConnectionError = err instanceof Error ? err.message : 'Unknown MongoDB connection error';
      client = null;
      database = null;
      return null;
    } finally {
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

/**
 * Pings active database or triggers a clean reconnect if dropped transiently.
 */
export async function ensureDatabaseConnected(): Promise<Db | null> {
  if (database) {
    try {
      await database.command({ ping: 1 });
      return database;
    } catch (err) {
      lastConnectionError = err instanceof Error ? err.message : 'Ping failed';
      client = null;
      database = null;
    }
  }
  return connectToDatabase();
}

export function getDb(): Db | null {
  return database;
}

export function isDatabaseConnected(): boolean {
  return database !== null;
}

export function getLastConnectionError(): string | null {
  return lastConnectionError;
}

export function getLastConnectedAt(): string | null {
  return lastConnectedAt;
}

export async function closeDatabase(): Promise<void> {
  if (client) {
    const active = client;
    client = null;
    database = null;
    await active.close();
  }
}
