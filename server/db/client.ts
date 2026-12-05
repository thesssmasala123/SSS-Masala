import { MongoClient, type Db } from 'mongodb';
import { env } from '../config/env.js';

let client: MongoClient | null = null;
let database: Db | null = null;
let lastConnectionError: string | null = null;

export async function connectToDatabase(): Promise<Db | null> {
  if (database) return database;
  if (!env.mongodbUri) {
    lastConnectionError = 'MONGODB_URI is not configured.';
    return null;
  }

  try {
    client = new MongoClient(env.mongodbUri, {
      serverSelectionTimeoutMS: 5000,
    });
    await client.connect();
    await client.db('admin').command({ ping: 1 });
    database = client.db(env.mongodbDbName);
    lastConnectionError = null;
    return database;
  } catch (err) {
    lastConnectionError = err instanceof Error ? err.message : 'Unknown MongoDB connection error';
    client = null;
    database = null;
    return null;
  }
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

export async function closeDatabase(): Promise<void> {
  if (client) {
    await client.close();
    client = null;
    database = null;
  }
}
