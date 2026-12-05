import { DatabaseSync } from 'node:sqlite';

/** SQLite-backed D1 test adapter. Production supplies the Worker DB binding. */
export function localD1() {
  const database = new DatabaseSync(':memory:');
  const execute = Symbol('execute');

  function prepare(sql, params = []) {
    const statement = database.prepare(sql);
    return {
      bind: (...values) => prepare(sql, values),
      async first(column) {
        const row = statement.get(...params);
        return (column === undefined ? row : row?.[column]) ?? null;
      },
      async all() {
        return { success: true, results: statement.all(...params) };
      },
      async raw({ columnNames = false } = {}) {
        const rows = statement.all(...params).map(row => Object.values(row));
        return columnNames ? [statement.columns().map(column => column.name), ...rows] : rows;
      },
      [execute]() {
        if (statement.columns().length) {
          return { success: true, results: statement.all(...params) };
        }
        const { changes, lastInsertRowid } = statement.run(...params);
        return { success: true, results: [], meta: { changes, last_row_id: lastInsertRowid } };
      },
      async run() {
        return this[execute]();
      }
    };
  }

  return {
    prepare,
    exec: sql => database.exec(sql),
    close: () => database.close(),
    async batch(statements) {
      database.exec('BEGIN');
      try {
        const results = statements.map(statement => statement[execute]());
        database.exec('COMMIT');
        return results;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    }
  };
}
