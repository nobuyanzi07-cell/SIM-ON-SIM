import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { SaveRepository, migrate, type SqlDb } from '../src/db/repository.ts';
import { ageUp, createLife, resolveChoice } from '../src/engine/engine.ts';
import type { GameState } from '../src/engine/types.ts';

function open(path: string): SqlDb & { close(): void } {
  const db = new DatabaseSync(path);
  return {
    close: () => db.close(),
    execAsync: async (sql) => db.exec(sql),
    runAsync: async (sql, p) => db.prepare(sql).run(...p),
    getFirstAsync: async <T,>(sql: string, p: (string | number | null)[]) => (db.prepare(sql).get(...p) as T | undefined) ?? null,
    getAllAsync: async <T,>(sql: string, p: (string | number | null)[]) => db.prepare(sql).all(...p) as T[],
    withTransactionAsync: async (task) => {
      db.exec('BEGIN');
      try { await task(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}
const play = (s: GameState): GameState => {
  const r = s.pendingEventId ? resolveChoice(s, 0) : ageUp(s);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};

test('a life survives closing and reopening the database file', async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'uls-')), 'save.db');
  let db = open(path);
  await migrate(db);
  let repo = new SaveRepository(db);
  let s = createLife({ id: 'one', seed: 5 });
  await repo.save(s);
  // Fire saves without waiting, as fast tapping does.
  const saves: Promise<void>[] = [];
  for (let i = 0; i < 30 && s.alive; i++) { s = play(s); saves.push(repo.save(s)); }
  await Promise.all(saves);
  db.close();

  db = open(path);
  await migrate(db); // Running migrations again must be harmless.
  repo = new SaveRepository(db);
  assert.deepEqual(await repo.loadActive(), s);
  db.close();
});

test('a save from version 1 opens with a working economy', async () => {
  const db = open(':memory:');
  await migrate(db);
  const repo = new SaveRepository(db);
  const s = createLife({ id: 'old', seed: 3 });
  await repo.save(s);
  const { events, world, shares, ventures, holdingName, office, pastOffices, fame, flags, generation, ...old } = s;
  await db.runAsync('UPDATE lives SET state = ?, save_version = 1 WHERE id = ?', [JSON.stringify(old), 'old']);
  let loaded = await repo.load('old');
  assert.equal(loaded!.world.companies.length, 10);
  for (let i = 0; i < 40 && loaded!.alive; i++) loaded = play(loaded!);
  assert.ok(loaded!.age > 18);
});

test('lives are listed, kept apart and deleted with their events', async () => {
  const db = open(':memory:');
  await migrate(db);
  const repo = new SaveRepository(db);
  const a = createLife({ id: 'a', seed: 1 });
  const b = createLife({ id: 'b', seed: 2 });
  await repo.save(a);
  await repo.save(b);
  assert.equal((await repo.list()).length, 2);
  await repo.remove('b');
  assert.equal(await repo.loadActive(), null);
  assert.deepEqual(await repo.load('a'), a);
  const left = await db.getAllAsync<{ life_id: string }>('SELECT DISTINCT life_id FROM life_events', []);
  assert.deepEqual(left.map((r) => r.life_id), ['a']);
});
