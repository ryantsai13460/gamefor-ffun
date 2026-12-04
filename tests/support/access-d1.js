import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const schema = readFileSync(new URL('../../private-arcade/migrations/0001.sql', import.meta.url), 'utf8');

export function openAccessD1(path = ':memory:') {
  const sqlite = new DatabaseSync(path);
  try {
    if (!sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'arcade_accounts'").get()) {
      sqlite.exec('BEGIN IMMEDIATE');
      sqlite.exec(schema);
      sqlite.exec('COMMIT');
    }
  } catch (error) {
    sqlite.close();
    throw error;
  }
  const db = {
    withSession(constraint) {
      if (constraint !== 'first-primary') throw new Error('Expected a session starting from the primary database');
      return db;
    },
    prepare(sql) {
      const prepare = values => {
        const statement = sqlite.prepare(sql);
        return {
          async first() { return statement.get(...values) ?? null; },
          async all() { return { results: statement.all(...values) }; },
          async run() { return { meta: statement.run(...values) }; },
          batchEntry: () => ({ results: statement.all(...values) })
        };
      };
      return { bind: (...values) => prepare(values), all: () => prepare([]).all() };
    },
    async batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(statement => statement.batchEntry());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  return { db, sqlite, close() { sqlite.close(); } };
}
