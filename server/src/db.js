import pg from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://root:2FcnUM6kTnKkbJnQ9UUMB28lnxQn0c6x@dpg-d8lss3navr4c739015n0-a.singapore-postgres.render.com/tbx_hrms',
  ssl: { rejectUnauthorized: false }
});

pool.on('connect', client => {
  client.query('SET search_path TO finance, public');
});

const schema = `
CREATE SCHEMA IF NOT EXISTS finance;
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  reset_token VARCHAR(255),
  reset_expiry TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('bank','cash','credit_card','debit_card','wallet')),
  opening_balance NUMERIC NOT NULL DEFAULT 0,
  credit_limit NUMERIC DEFAULT NULL,
  color VARCHAR(50) DEFAULT '#2563eb',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  deductions NUMERIC DEFAULT 0,
  category VARCHAR(255) NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  linked_transaction_id INTEGER REFERENCES transactions(id) ON DELETE CASCADE,
  tags TEXT DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS budgets (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  month VARCHAR(10) NOT NULL,
  category VARCHAR(255) NOT NULL,
  limit_amount NUMERIC NOT NULL CHECK (limit_amount >= 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, month, category)
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  target_amount NUMERIC NOT NULL CHECK (target_amount >= 0),
  current_amount NUMERIC NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS goal_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  goal_id INTEGER REFERENCES savings_goals(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  date DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS investments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL,
  name VARCHAR(255) NOT NULL,
  invested_amount NUMERIC NOT NULL CHECK (invested_amount >= 0),
  current_value NUMERIC NOT NULL CHECK (current_value >= 0),
  purchase_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS balances (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN ('lent', 'borrowed')),
  person_name VARCHAR(255) NOT NULL,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  date DATE NOT NULL,
  due_date DATE NOT NULL,
  note TEXT,
  settled INTEGER NOT NULL DEFAULT 0 CHECK (settled IN (0, 1)),
  interest_rate NUMERIC DEFAULT 0,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  emi_amount NUMERIC DEFAULT NULL,
  emi_day INTEGER DEFAULT NULL,
  emi_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  last_emi_processed DATE DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS repayments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  balance_id INTEGER REFERENCES balances(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount >= 0),
  date DATE NOT NULL,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS sips (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0 CHECK (amount >= 0),
  debit_day INTEGER NOT NULL DEFAULT 1 CHECK (debit_day BETWEEN 1 AND 31),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  last_processed DATE DEFAULT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS recurring_transactions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount NUMERIC NOT NULL CHECK (amount > 0),
  category VARCHAR(255) NOT NULL,
  description TEXT,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  to_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  tags TEXT,
  day_of_month INTEGER NOT NULL CHECK (day_of_month BETWEEN 1 AND 31),
  last_processed DATE,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`;

pool.query(schema)
  .then(() => console.log('PostgreSQL schema initialized'))
  .catch(e => console.error('Error initializing schema:', e));

export const query = async (text, params) => {
  return pool.query(text, params);
};

export const get = async (text, params) => {
  const { rows } = await pool.query(text, params);
  return rows[0];
};

export const all = async (text, params) => {
  const { rows } = await pool.query(text, params);
  return rows;
};

export const run = async (text, params) => {
  const { rows } = await pool.query(text, params);
  return rows[0]; // useful for RETURNING *
};
