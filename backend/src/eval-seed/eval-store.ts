import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MongoClient, ObjectId, type Db } from 'mongodb';
import Stripe from 'stripe';
import { EVAL_DIR, type EvalConfig } from './eval-config';

/**
 * What the seed already created, by Seed ID, saved after every step in
 * `eval-seed/state.local.json`. A run that stops half-way is started again
 * with the same command and continues after the last finished step.
 */
export class SeedState {
  static readonly FILE = join(EVAL_DIR, 'state.local.json');
  private readonly data: Record<string, unknown>;

  private constructor(data: Record<string, unknown>) {
    this.data = data;
  }

  static load(): SeedState {
    return new SeedState(
      existsSync(SeedState.FILE)
        ? (JSON.parse(readFileSync(SeedState.FILE, 'utf8')) as Record<
            string,
            unknown
          >)
        : {},
    );
  }

  static exists(): boolean {
    return existsSync(SeedState.FILE);
  }

  get<T>(key: string): T | undefined {
    return this.data[key] as T | undefined;
  }

  set(key: string, value: unknown): void {
    this.data[key] = value;
    writeFileSync(SeedState.FILE, JSON.stringify(this.data, null, 2));
  }

  all(): Record<string, unknown> {
    return this.data;
  }

  /** Runs `make` once per key; a later run returns the saved result. */
  async step<T>(key: string, make: () => Promise<T>): Promise<T> {
    if (key in this.data) return this.data[key] as T;
    log(`  ${key}`);
    const value = await make();
    this.set(key, value ?? true);
    return value;
  }
}

export function log(message: string): void {
  console.log(message);
}

export async function connect(
  config: EvalConfig,
): Promise<{ client: MongoClient; db: Db }> {
  const client = new MongoClient(config.mongoUri);
  await client.connect();
  return { client, db: client.db(config.dbName) };
}

export const oid = (id: string): ObjectId => new ObjectId(id);

export function stripeOf(config: EvalConfig): Stripe {
  return new Stripe(config.stripeSecretKey);
}

export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Polls `check` every 2 s until it returns true or `seconds` pass. */
export async function waitFor(
  what: string,
  seconds: number,
  check: () => Promise<boolean>,
): Promise<void> {
  const until = Date.now() + seconds * 1000;
  while (Date.now() < until) {
    if (await check()) return;
    await sleep(2000);
  }
  throw new Error(`Timed out after ${seconds}s waiting for ${what}`);
}
