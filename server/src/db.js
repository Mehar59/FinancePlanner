import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'finance.db');

export const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// ── Core schema ──────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('bank','cash','credit_card','debit_card','wallet')),
    opening_balance REAL NOT NULL DEFAULT 0,
    credit_limit REAL DEFAULT NULL,
    color TEXT DEFAULT '#2563eb',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
    amount REAL NOT NULL CHECK (amount >= 0),
    category TEXT NOT NULL,
    description TEXT,
    date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    limit_amount REAL NOT NULL CHECK (limit_amount >= 0),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(month, category)
  );

  CREATE TABLE IF NOT EXISTS savings_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    target_amount REAL NOT NULL CHECK (target_amount >= 0),
    current_amount REAL NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
    target_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS investments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    invested_amount REAL NOT NULL CHECK (invested_amount >= 0),
    current_value REAL NOT NULL CHECK (current_value >= 0),
    purchase_date TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS balances (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    type TEXT NOT NULL CHECK (type IN ('lent', 'borrowed')),
    person_name TEXT NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    note TEXT,
    settled INTEGER NOT NULL DEFAULT 0 CHECK (settled IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS goal_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    date TEXT NOT NULL,
    FOREIGN KEY(goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS repayments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    balance_id INTEGER NOT NULL,
    amount REAL NOT NULL CHECK (amount >= 0),
    date TEXT NOT NULL,
    FOREIGN KEY(balance_id) REFERENCES balances(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT
  );
`);

// ── Safe column migrations ───────────────────────────────────────────────────
const safeAlter = (sql) => { try { db.exec(sql); } catch (_) {} };

safeAlter('ALTER TABLE balances ADD COLUMN interest_rate REAL DEFAULT 0');
safeAlter('ALTER TABLE balances ADD COLUMN account_id INTEGER DEFAULT NULL');
safeAlter('ALTER TABLE transactions ADD COLUMN deductions REAL DEFAULT 0');
safeAlter('ALTER TABLE transactions ADD COLUMN account_id INTEGER DEFAULT NULL');
safeAlter('ALTER TABLE transactions ADD COLUMN tags TEXT DEFAULT \'\'');
safeAlter('ALTER TABLE repayments ADD COLUMN account_id INTEGER DEFAULT NULL');

// ── Paise migration (one-time) ──────────────────────────────────────────────
db.exec("INSERT OR IGNORE INTO meta (key, value) VALUES ('migrated_paise', '0')");
const migrated = db.prepare("SELECT value FROM meta WHERE key = 'migrated_paise'").get().value;
if (migrated === '0') {
  db.exec('UPDATE transactions SET amount = ROUND(amount * 100), deductions = ROUND(deductions * 100)');
  db.exec('UPDATE budgets SET limit_amount = ROUND(limit_amount * 100)');
  db.exec('UPDATE savings_goals SET target_amount = ROUND(target_amount * 100), current_amount = ROUND(current_amount * 100)');
  db.exec('UPDATE investments SET invested_amount = ROUND(invested_amount * 100), current_value = ROUND(current_value * 100)');
  db.exec('UPDATE balances SET amount = ROUND(amount * 100)');
  db.exec('UPDATE accounts SET opening_balance = ROUND(opening_balance * 100)');
  db.exec("UPDATE meta SET value = '1' WHERE key = 'migrated_paise'");
}

// ── Auto-create Default Cash account & link orphan transactions ─────────────
db.exec("INSERT OR IGNORE INTO meta (key, value) VALUES ('accounts_migrated', '0')");
const acctMigrated = db.prepare("SELECT value FROM meta WHERE key = 'accounts_migrated'").get().value;
if (acctMigrated === '0') {
  const existing = db.prepare("SELECT id FROM accounts WHERE name = 'Cash' AND type = 'cash'").get();
  let cashId;
  if (!existing) {
    const info = db.prepare("INSERT INTO accounts (name, type, opening_balance) VALUES ('Cash', 'cash', 0)").run();
    cashId = info.lastInsertRowid;
  } else {
    cashId = existing.id;
  }
  db.prepare("UPDATE transactions SET account_id = ? WHERE account_id IS NULL").run(cashId);
  db.exec("UPDATE meta SET value = '1' WHERE key = 'accounts_migrated'");
}

// ── Query helpers ────────────────────────────────────────────────────────────
export function all(sql, params = {}) {
  return db.prepare(sql).all(params);
}

export function get(sql, params = {}) {
  return db.prepare(sql).get(params);
}

export function run(sql, params = {}) {
  return db.prepare(sql).run(params);
}
