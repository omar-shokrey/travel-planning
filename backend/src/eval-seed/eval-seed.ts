import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Db } from 'mongodb';
import { ApiError } from './api-client';
import { EVAL_DIR, loadEvalConfig, type EvalConfig } from './eval-config';
import { dayPlus, parseEvalDate } from './eval-dates';
import {
  AIRLINES,
  FLIGHTS,
  HOTELS,
  MODERATOR_PASSWORD,
  TRAVELLERS,
  TRAVELLER_PASSWORD,
} from './eval-plan';
import { EvalSeedService } from './eval-seed.service';
import { connect, log, SeedState, stripeOf } from './eval-store';

/** Never touched by the reset: the official reference data and the seeded admin. */
const KEPT_COLLECTIONS = ['countries', 'cities', 'airports', 'attractions'];
const OUTPUT_FILE = join(EVAL_DIR, 'output.local.md');

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

const flag = (name: string): boolean => process.argv.includes(name);

async function main(): Promise<void> {
  const command = process.argv[2];
  const config = loadEvalConfig();
  log(`Database "${config.dbName}", API ${config.apiUrl}`);
  const { client, db } = await connect(config);
  try {
    if (command === 'seed') await seed(config, db);
    else if (command === 'reapply') await reapply(config, db);
    else if (command === 'reset') await reset(config, db);
    else
      throw new Error(
        'Use: seed --date YYYY-MM-DD [--dry-run] | reapply | reset [--dry-run | --yes]',
      );
  } finally {
    await client.close();
  }
}

async function seed(config: EvalConfig, db: Db): Promise<void> {
  const state = SeedState.load();
  const savedDate = state.get<string>('D');
  const d = parseEvalDate(argument('--date') ?? savedDate);
  if (savedDate && savedDate !== d) {
    throw new Error(
      `This database was seeded for D = ${savedDate}. Run "npm run seed:eval:reset -- --yes" first to seed for ${d}.`,
    );
  }
  if (!savedDate) {
    const others = await db
      .collection('users')
      .countDocuments({ email: { $ne: config.adminEmail } });
    if (others > 0) {
      throw new Error(
        `The database already has ${others} account(s) besides the admin, but no seed state file. Run "npm run seed:eval:reset -- --yes" first.`,
      );
    }
  }

  const service = new EvalSeedService(config, db, stripeOf(config), state, d);
  if (flag('--dry-run')) {
    await service.preflight();
    log(`\nDry run for D = ${d}: nothing written. The seed would create:`);
    log(
      `  ${TRAVELLERS.length} travellers, ${AIRLINES.length + HOTELS.length} moderators, ${AIRLINES.length} airlines, ${HOTELS.length} hotels`,
    );
    for (const f of FLIGHTS)
      log(
        `  ${f.key} ${f.number} ${f.from}->${f.to} on ${dayPlus(d, f.day)} ${f.time} (local)`,
      );
    log(
      '  bookings FB1-FB7, HB1-HB6, 11 RV1 stays and reviews, itineraries I1-I7 + I3c, posts P1-P15, reports REP1-REP4',
    );
    return;
  }

  state.set('D', d);
  log(
    `Seeding for D = ${d}. If a step fails, fix the cause and run the same command again: finished steps are skipped.\n`,
  );
  await service.run();
  log('\nRe-applying the rows that expire (U4, S1, HOLD-F5)');
  const reapplied = await service.reapply();
  writeOutput(config, state, service, reapplied);
  log(`\nDone. Accounts, ids and facts for the TA are in ${OUTPUT_FILE}`);
}

async function reapply(config: EvalConfig, db: Db): Promise<void> {
  const state = SeedState.load();
  const d = state.get<string>('D');
  if (!d)
    throw new Error(
      'Nothing was seeded yet: run "npm run seed:eval -- --date YYYY-MM-DD" first.',
    );
  const service = new EvalSeedService(config, db, stripeOf(config), state, d);
  const reapplied = await service.reapply();
  writeOutput(config, state, service, reapplied);
  log(
    `\nDone. Use the next 10 minutes (HOLD-F5) and 15 minutes (U4). Details in ${OUTPUT_FILE}`,
  );
}

/**
 * Empties the deployment database except the reference data and the admin
 * account, so the seed can run again. Only this database: the name checks in
 * eval-config.ts ran before we got here.
 */
async function reset(config: EvalConfig, db: Db): Promise<void> {
  const collections = (
    await db.listCollections({}, { nameOnly: true }).toArray()
  )
    .map((c) => c.name)
    .filter(
      (name) => !KEPT_COLLECTIONS.includes(name) && !name.startsWith('system.'),
    );
  log(
    `Reset of "${config.dbName}" keeps ${KEPT_COLLECTIONS.join(', ')} and the admin ${config.adminEmail}.`,
  );
  for (const name of collections) {
    const filter =
      name === 'users' ? { email: { $ne: config.adminEmail } } : {};
    const count = await db.collection(name).countDocuments(filter);
    log(
      `  ${name}: ${count} document(s) ${flag('--yes') ? 'deleted' : 'would be deleted'}`,
    );
    if (flag('--yes') && count > 0)
      await db.collection(name).deleteMany(filter);
  }
  if (!flag('--yes')) {
    log('\nNothing was deleted. Run again with --yes to delete.');
    return;
  }
  rmSync(SeedState.FILE, { force: true });
  log(
    '\nDone. The seed state file was removed too. Uploaded files on Render are not deleted (they are wiped on its next restart).',
  );
}

function writeOutput(
  config: EvalConfig,
  state: SeedState,
  service: EvalSeedService,
  reapplied: Record<string, unknown>,
): void {
  const all = state.all();
  const id = (key: string): string => {
    const value = all[key] as { id?: string } | string | undefined;
    return typeof value === 'string' ? value : (value?.id ?? '');
  };
  const lines: string[] = [];
  lines.push(`# Evaluation seed: D = ${String(all.D)}`, '');
  lines.push(`API: ${config.apiUrl}  ·  database: ${config.dbName}`, '');
  lines.push(
    '## Accounts',
    '',
    '| Seed ID | Email | Password | Role | Note |',
    '|---|---|---|---|---|',
  );
  lines.push(`| A1 | ${config.adminEmail} | (your ADMIN_PASSWORD) | admin | |`);
  for (const t of TRAVELLERS) {
    const note =
      t.key === 'U3'
        ? 'Suspended'
        : t.key === 'U4'
          ? 'Locked after seed:eval:reapply'
          : t.key.startsWith('T')
            ? 'extra traveller (reviews, Luxor posts)'
            : '';
    lines.push(
      `| ${t.key} | ${t.email} | ${TRAVELLER_PASSWORD} | user | ${note} |`,
    );
  }
  for (const a of AIRLINES)
    lines.push(
      `| ${a.moderatorKey} | ${a.moderatorEmail} | ${MODERATOR_PASSWORD} | airline moderator of ${a.key} | |`,
    );
  for (const h of HOTELS)
    lines.push(
      `| ${h.moderatorKey} | ${h.moderatorEmail} | ${MODERATOR_PASSWORD} | hotel moderator of ${h.key} | |`,
    );
  lines.push(
    '',
    'NEW-MOD and the live registration (ACC-S01) need unused emails: use e.g. newmod.eval@example.com and newuser.eval@example.com.',
  );

  lines.push(
    '',
    '## Facts for the TA',
    '',
    '```json',
    JSON.stringify(service.summaryFacts(), null, 2),
    '```',
  );
  lines.push(
    '',
    '## Re-applied rows',
    '',
    '```json',
    JSON.stringify(reapplied, null, 2),
    '```',
  );

  lines.push(
    '',
    '## Ids by Seed ID',
    '',
    '| Key | Id | Details |',
    '|---|---|---|',
  );
  for (const [key, value] of Object.entries(all)) {
    if (key === 'D' || value === true) continue;
    const details =
      typeof value === 'object' && value
        ? JSON.stringify({ ...value, id: undefined })
        : '';
    lines.push(
      `| ${key} | ${id(key)} | ${details === '{}' ? '' : details.replace(/\|/g, '/')} |`,
    );
  }
  lines.push(
    '',
    '## Prepared by hand (not seeded)',
    '',
    '- IMG: valid.jpg, valid.png, doc.pdf, big.jpg (> 5 MB), 6 valid images, an airline logo',
    '- NEW-MOD / AL3 / H3: name, code or address and a logo or photo file, created live',
    '- BUILD: the saved `next build` output of the evaluated version',
    '- FXF: a way to make the FX call fail (see the README)',
    '- CFG: Stripe dashboard open; webhook endpoint added in Stripe',
  );
  writeFileSync(OUTPUT_FILE, lines.join('\n') + '\n');
}

main().catch((error: unknown) => {
  if (error instanceof ApiError) {
    console.error(`\nFAILED: ${error.message}`);
  } else {
    console.error(
      `\nFAILED: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  console.error(
    'Fix the cause and run the same command again: finished steps are skipped.',
  );
  process.exitCode = 1;
});
