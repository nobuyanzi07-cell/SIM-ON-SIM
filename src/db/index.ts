import { openDatabaseAsync } from 'expo-sqlite';
import { SaveRepository, migrate, type SqlDb } from './repository.ts';

let repository: Promise<SaveRepository> | null = null;

export function getRepository(): Promise<SaveRepository> {
  repository ??= (async () => {
    const db = (await openDatabaseAsync('ultimate-life-sim.db')) as unknown as SqlDb;
    await migrate(db);
    return new SaveRepository(db);
  })().catch((error: unknown) => {
    repository = null; // Let the next call try again.
    throw error;
  });
  return repository;
}
