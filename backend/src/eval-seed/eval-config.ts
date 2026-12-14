import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseEnv } from 'node:util';

/**
 * Settings of the evaluation seed. They come from `backend/eval-seed/.env.eval`
 * (git-ignored), never from `backend/.env`, so the seed cannot reach the
 * team's shared database by accident.
 */
export interface EvalConfig {
  /** The deployment database: its name must equal `dbName`. */
  mongoUri: string;
  dbName: string;
  /** Names that are never accepted, such as the shared team database. */
  deniedDbNames: string[];
  /** The deployed API, with `/api`, e.g. https://travel.onrender.com/api. */
  apiUrl: string;
  stripeSecretKey: string;
  adminEmail: string;
  adminPassword: string;
  /** Airport and city used where the Seed List says Luxor. */
  luxorAirport: string;
  luxorCity: string;
}

export const EVAL_DIR = join(__dirname, '..', '..', 'eval-seed');
export const ENV_FILE = join(EVAL_DIR, '.env.eval');

/** The database name of a MongoDB connection string (the path), or ''. */
export function databaseNameOf(uri: string): string {
  const withoutQuery = uri.split('?')[0];
  const afterHosts = withoutQuery.replace(/^mongodb(\+srv)?:\/\/[^/]*/, '');
  return decodeURIComponent(afterHosts.replace(/^\//, ''));
}

export function loadEvalConfig(): EvalConfig {
  if (!existsSync(ENV_FILE)) {
    throw new Error(
      `Missing ${ENV_FILE}. Copy eval-seed/env.eval.example to eval-seed/.env.eval and fill it in.`,
    );
  }
  const env = parseEnv(readFileSync(ENV_FILE, 'utf8'));
  const need = (name: string): string => {
    const value = env[name]?.trim();
    if (!value) throw new Error(`${name} is empty in eval-seed/.env.eval`);
    return value;
  };

  const config: EvalConfig = {
    mongoUri: need('MONGODB_URI'),
    dbName: need('EVAL_DB_NAME'),
    deniedDbNames: (env.DENIED_DB_NAMES ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
    apiUrl: need('EVAL_API_URL').replace(/\/+$/, ''),
    stripeSecretKey: need('STRIPE_SECRET_KEY'),
    adminEmail: need('ADMIN_EMAIL').toLowerCase(),
    adminPassword: need('ADMIN_PASSWORD'),
    luxorAirport: env.LUXOR_AIRPORT?.trim() || 'LXR',
    luxorCity: env.LUXOR_CITY?.trim() || 'luxor',
  };
  assertSafe(config);
  return config;
}

/** Stops before anything is read or written when a setting looks wrong. */
export function assertSafe(config: EvalConfig): void {
  const actual = databaseNameOf(config.mongoUri);
  if (!actual) {
    throw new Error(
      'MONGODB_URI has no database name. Add it after the host, e.g. ...mongodb.net/travel-deploy?...',
    );
  }
  if (actual !== config.dbName) {
    throw new Error(
      `MONGODB_URI names the database "${actual}", but EVAL_DB_NAME is "${config.dbName}". Nothing was done.`,
    );
  }
  if (config.deniedDbNames.includes(actual)) {
    throw new Error(
      `"${actual}" is in DENIED_DB_NAMES (the shared team database). Nothing was done.`,
    );
  }
  if (!config.stripeSecretKey.startsWith('sk_test_')) {
    throw new Error(
      'STRIPE_SECRET_KEY must be a test key (sk_test_...). Nothing was done.',
    );
  }
  if (!/^https?:\/\/.+\/api$/.test(config.apiUrl)) {
    throw new Error(
      'EVAL_API_URL must be the deployed API ending in /api, e.g. https://travel.onrender.com/api',
    );
  }
}
