import { createWorld } from '../engine/world.ts';
import { SAVE_VERSION, type GameState, type LifeEvent } from '../engine/types.ts';

/** The small part of expo-sqlite this file uses. Tests supply Node's own SQLite instead. */
export interface SqlDb {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: (string | number | null)[]): Promise<unknown>;
  getFirstAsync<T>(sql: string, params: (string | number | null)[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params: (string | number | null)[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface LifeSummary {
  id: string;
  name: string;
  age: number;
  alive: number;
  updated_at: number;
}

/** Append only. Each entry upgrades the database by one version and is never edited after release. */
const MIGRATIONS: string[] = [
  `CREATE TABLE lives (
     id TEXT PRIMARY KEY NOT NULL,
     name TEXT NOT NULL,
     age INTEGER NOT NULL,
     alive INTEGER NOT NULL,
     save_version INTEGER NOT NULL,
     state TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   );
   CREATE TABLE life_events (
     life_id TEXT NOT NULL REFERENCES lives(id) ON DELETE CASCADE,
     seq INTEGER NOT NULL,
     age INTEGER NOT NULL,
     kind TEXT NOT NULL,
     text TEXT NOT NULL,
     effects TEXT,
     PRIMARY KEY (life_id, seq)
   );
   CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
   CREATE INDEX lives_updated ON lives(updated_at DESC);`,
];

export async function migrate(db: SqlDb): Promise<void> {
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version', []);
  const current = row?.user_version ?? 0;
  for (let version = current; version < MIGRATIONS.length; version++) {
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[version]!);
      await db.execAsync(`PRAGMA user_version = ${version + 1};`);
    });
  }
}

/** Upgrades old saves. When GameState changes shape, raise SAVE_VERSION and add a step here. */
function upgradeState(raw: unknown, version: number): Omit<GameState, 'events'> {
  if (version > SAVE_VERSION) throw new Error('This save was made by a newer version of the game.');
  let state = raw as Omit<GameState, 'events'>;
  if (version < 2) {
    // Version 2 added the economy, companies, politics and fame.
    state = { ...state, fame: 0, generation: 1, flags: [], world: createWorld(), shares: [], ventures: [], holdingName: null, office: null, pastOffices: [] };
  }
  return state;
}

export class SaveRepository {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private db: SqlDb) {}

  /** Runs one database job at a time, so quick taps cannot interleave two saves. */
  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = this.queue.then(job, job);
    this.queue = result.catch(() => undefined);
    return result;
  }

  save(state: GameState): Promise<void> {
    return this.enqueue(() =>
      this.db.withTransactionAsync(async () => {
        const { events, ...rest } = state;
        await this.db.runAsync(
          `INSERT INTO lives (id, name, age, alive, save_version, state, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET name = excluded.name, age = excluded.age, alive = excluded.alive,
             save_version = excluded.save_version, state = excluded.state, updated_at = excluded.updated_at`,
          [state.id, `${state.character.firstName} ${state.character.lastName}`, state.age, state.alive ? 1 : 0, SAVE_VERSION, JSON.stringify(rest), Date.now()],
        );
        const last = await this.db.getFirstAsync<{ seq: number | null }>('SELECT MAX(seq) AS seq FROM life_events WHERE life_id = ?', [state.id]);
        for (const e of events.slice(last?.seq ?? 0)) {
          await this.db.runAsync('INSERT INTO life_events (life_id, seq, age, kind, text, effects) VALUES (?, ?, ?, ?, ?, ?)', [
            state.id, e.seq, e.age, e.kind, e.text, e.effects ? JSON.stringify(e.effects) : null,
          ]);
        }
        await this.db.runAsync(
          `INSERT INTO settings (key, value) VALUES ('active_life', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
          [state.id],
        );
      }),
    );
  }

  load(id: string): Promise<GameState | null> {
    return this.enqueue(async () => {
      const row = await this.db.getFirstAsync<{ state: string; save_version: number }>('SELECT state, save_version FROM lives WHERE id = ?', [id]);
      if (!row) return null;
      const rows = await this.db.getAllAsync<{ seq: number; age: number; kind: string; text: string; effects: string | null }>(
        'SELECT seq, age, kind, text, effects FROM life_events WHERE life_id = ? ORDER BY seq',
        [id],
      );
      const events = rows.map((r) => ({
        seq: r.seq, age: r.age, kind: r.kind, text: r.text, ...(r.effects ? { effects: JSON.parse(r.effects) } : {}),
      })) as LifeEvent[];
      return { ...upgradeState(JSON.parse(row.state), row.save_version), events };
    });
  }

  async loadActive(): Promise<GameState | null> {
    const row = await this.enqueue(() => this.db.getFirstAsync<{ value: string }>(`SELECT value FROM settings WHERE key = 'active_life'`, []));
    return row ? this.load(row.value) : null;
  }

  list(): Promise<LifeSummary[]> {
    return this.enqueue(() => this.db.getAllAsync<LifeSummary>('SELECT id, name, age, alive, updated_at FROM lives ORDER BY updated_at DESC', []));
  }

  remove(id: string): Promise<void> {
    return this.enqueue(async () => {
      await this.db.runAsync('DELETE FROM lives WHERE id = ?', [id]);
    });
  }
}
