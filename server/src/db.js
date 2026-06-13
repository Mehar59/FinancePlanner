import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'finance.db');

export const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  reset_token TEXT,
  reset_expiry TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('bank','cash','credit_card','debit_card','wallet')),
  opening_balance REAL NOT NULL DEFAULT 0,
  credit_limit REAL DEFAULT NULL,
  color TEXT DEFAULT '#2563eb',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount REAL NOT NULL CHECK (amount >= 0),
  deductions REAL DEFAULT 0,
  category TEXT NOT NULL,
  description TEXT,
  date TEXT NOT NULL,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  linked_transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
  tags TEXT DEFAULT '',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS budgets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  category TEXT NOT NULL,
  limit_amount REAL NOT NULL CHECK (limit_amount >= 0),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, month, category)
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target_amount REAL NOT NULL CHECK (target_amount >= 0),
  current_amount REAL NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS goal_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  goal_id INTEGER REFERENCES savings_goals(id) ON DELETE CASCADE,
  amount REAL NOT NULL CHECK (amount >= 0),
  date TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS investments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  name TEXT NOT NULL,
  invested_amount REAL NOT NULL CHECK (invested_amount >= 0),
  current_value REAL NOT NULL CHECK (current_value >= 0),
  purchase_date TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS balances (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('lent', 'borrowed')),
  person_name TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount >= 0),
  date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  note TEXT,
  settled INTEGER NOT NULL DEFAULT 0 CHECK (settled IN (0, 1)),
  interest_rate REAL DEFAULT 0,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  emi_amount REAL DEFAULT NULL,
  emi_day INTEGER DEFAULT NULL,
  emi_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  last_emi_processed TEXT DEFAULT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS repayments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  balance_id INTEGER REFERENCES balances(id) ON DELETE CASCADE,
  amount REAL NOT NULL CHECK (amount >= 0),
  date TEXT NOT NULL,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount REAL NOT NULL DEFAULT 0 CHECK (amount >= 0),
  debit_day INTEGER NOT NULL DEFAULT 1 CHECK (debit_day BETWEEN 1 AND 31),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  last_processed TEXT DEFAULT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recurring_transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount REAL NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL,
  description TEXT,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  to_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  tags TEXT,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  last_processed TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  color TEXT DEFAULT '#2563eb',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, name, type)
);

CREATE TABLE IF NOT EXISTS monthly_plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  expected_income REAL NOT NULL DEFAULT 0 CHECK (expected_income >= 0),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, month)
);
`;

db.exec(schema);

// Migration: Add missing columns if they don't exist
const migrations = [
  'ALTER TABLE accounts ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE transactions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE transactions ADD COLUMN linked_transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE',
  'ALTER TABLE budgets ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE savings_goals ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE goal_transactions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE investments ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE balances ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE balances ADD COLUMN emi_amount REAL DEFAULT NULL',
  'ALTER TABLE balances ADD COLUMN emi_day INTEGER DEFAULT NULL',
  'ALTER TABLE balances ADD COLUMN emi_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL',
  'ALTER TABLE balances ADD COLUMN last_emi_processed TEXT DEFAULT NULL',
  'ALTER TABLE repayments ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE sips ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE',
  'ALTER TABLE recurring_transactions ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE'
];

for (const m of migrations) {
  try {
    db.exec(m);
  } catch (e) {
    // Ignore error if column already exists
  }
}

// Ensure orphaned rows are assigned to user 1 (the primary user) so they don't disappear
const tablesWithUser = ['accounts', 'transactions', 'budgets', 'savings_goals', 'goal_transactions', 'investments', 'balances', 'repayments', 'sips', 'recurring_transactions'];
for (const t of tablesWithUser) {
  try { db.exec(`UPDATE ${t} SET user_id = 1 WHERE user_id IS NULL`); } catch(e) {}
}

const prepareSqlite = (sql, params = []) => {
  const newParams = [];
  const newSql = sql
    .replace(/\$(\d+)/g, (match, p1) => {
      newParams.push(params[parseInt(p1) - 1]);
      return '?';
    })
    .replace(/ILIKE/g, 'LIKE')
    .replace(/NOW\(\)/g, "datetime('now')");
  return { newSql, newParams };
};

export const query = async (text, params = []) => {
  const { newSql, newParams } = prepareSqlite(text, params);
  return db.prepare(newSql).all(newParams);
};

export const get = async (text, params = []) => {
  const { newSql, newParams } = prepareSqlite(text, params);
  return db.prepare(newSql).get(newParams);
};

export const all = async (text, params = []) => {
  const { newSql, newParams } = prepareSqlite(text, params);
  return db.prepare(newSql).all(newParams);
};

export const run = async (text, params = []) => {
  const { newSql, newParams } = prepareSqlite(text, params);
  if (text.includes('RETURNING')) {
    return db.prepare(newSql).get(newParams);
  }
  const info = db.prepare(newSql).run(newParams);
  return { id: info.lastInsertRowid, ...info }; 
};
