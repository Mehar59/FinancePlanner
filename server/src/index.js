import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import nodemailer from 'nodemailer';
import { all, get, run, query } from './db.js';

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'capital-compass-super-secret-key-2026';

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use(morgan('dev'));

const toPaise = (v) => Math.round(Number(v || 0) * 100);
const fromPaise = (v) => Math.round(Number(v || 0)) / 100;
const required = (body, fields) => fields.filter((f) => body[f] === undefined || body[f] === '');
const fail = (res, err) => res.status(400).json({ error: err?.message || 'Something went wrong' });

const defaultCategories = [
  { name: 'Salary', type: 'income', color: '#10b981' },
  { name: 'Rent', type: 'expense', color: '#f43f5e' },
  { name: 'Groceries', type: 'expense', color: '#f59e0b' },
  { name: 'Transport', type: 'expense', color: '#3b82f6' },
  { name: 'Utilities', type: 'expense', color: '#8b5cf6' },
  { name: 'Entertainment', type: 'expense', color: '#ec4899' },
  { name: 'Dining Out', type: 'expense', color: '#f97316' },
  { name: 'Shopping', type: 'expense', color: '#06b6d4' },
  { name: 'Healthcare', type: 'expense', color: '#14b8a6' },
  { name: 'Miscellaneous', type: 'expense', color: '#64748b' }
];

const seedCategories = async (userId) => {
  for (const cat of defaultCategories) {
    await run('INSERT OR IGNORE INTO categories (user_id, name, type, color) VALUES ($1, $2, $3, $4)', [userId, cat.name, cat.type, cat.color]);
  }
};

// Migration: Seed categories for all users who don't have any
(async () => {
  try {
    const users = await all('SELECT id FROM users');
    for (const u of users) {
      const hasCategories = await get('SELECT id FROM categories WHERE user_id = $1 LIMIT 1', [u.id]);
      if (!hasCategories) {
        await seedCategories(u.id);
      }
    }
  } catch (e) {
    console.error('Migration failed:', e);
  }
})();

// ── AUTHENTICATION ───────────────────────────────────────────────────────────

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid token' });
    req.user = user;
    next();
  });
};

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_SERVER || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USERNAME || 'mehulpathak48@gmail.com',
    pass: process.env.SMTP_PASSWORD || 'zpgj vzrl mwjg nhvb',
  },
});

app.post('/api/auth/register', async (req, res) => {
  const missing = required(req.body, ['name', 'email', 'password']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  
  try {
    const existing = await get('SELECT id FROM users WHERE email = $1', [req.body.email]);
    if (existing) return res.status(400).json({ error: 'Email already in use' });

    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const user = await run('INSERT INTO users (name, email, password) VALUES ($1, $2, $3) RETURNING id, name, email', [req.body.name, req.body.email, hashedPassword]);
    
    // Create default Cash account for new user
    await run('INSERT INTO accounts (user_id, name, type, opening_balance) VALUES ($1, $2, $3, $4)', [user.id, 'Cash', 'cash', 0]);
    await seedCategories(user.id);

    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user });
  } catch (e) { fail(res, e); }
});

app.post('/api/auth/login', async (req, res) => {
  const missing = required(req.body, ['email', 'password']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });

  try {
    const user = await get('SELECT * FROM users WHERE email = $1', [req.body.email]);
    if (!user) return res.status(400).json({ error: 'Invalid email or password' });

    const valid = await bcrypt.compare(req.body.password, user.password);
    if (!valid) return res.status(400).json({ error: 'Invalid email or password' });

    const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (e) { fail(res, e); }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await get('SELECT id, name, email FROM users WHERE id = $1', [req.user.id]);
    res.json({ user });
  } catch (e) { fail(res, e); }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  if (!req.body.email) return res.status(422).json({ error: 'Email required' });
  try {
    const user = await get('SELECT id, name, email FROM users WHERE email = $1', [req.body.email]);
    if (!user) return res.status(200).json({ message: 'If email exists, reset link sent' });

    const resetToken = jwt.sign({ id: user.id, purpose: 'reset' }, JWT_SECRET, { expiresIn: '1h' });
    const expiry = new Date(Date.now() + 3600000).toISOString();
    
    await run('UPDATE users SET reset_token = $1, reset_expiry = $2 WHERE id = $3', [resetToken, expiry, user.id]);

    const resetLink = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password?token=${resetToken}`;
    
    await transporter.sendMail({
      from: `"Capital Compass" <${process.env.SMTP_USERNAME}>`,
      to: user.email,
      subject: 'Password Reset - Capital Compass',
      html: `
        <h2>Password Reset Request</h2>
        <p>Hi ${user.name},</p>
        <p>You requested a password reset. Click the link below to set a new password:</p>
        <a href="${resetLink}" style="display:inline-block;padding:10px 20px;background:#2563eb;color:white;text-decoration:none;border-radius:5px;">Reset Password</a>
        <p>If you did not request this, please ignore this email.</p>
      `
    });
    
    res.json({ message: 'Reset link sent to email' });
  } catch (e) { fail(res, e); }
});

app.post('/api/auth/reset-password', async (req, res) => {
  const missing = required(req.body, ['token', 'password']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });

  try {
    const decoded = jwt.verify(req.body.token, JWT_SECRET);
    if (decoded.purpose !== 'reset') throw new Error('Invalid token');

    const user = await get('SELECT id FROM users WHERE id = $1 AND reset_token = $2 AND reset_expiry > NOW()', [decoded.id, req.body.token]);
    if (!user) return res.status(400).json({ error: 'Token expired or invalid' });

    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    await run('UPDATE users SET password = $1, reset_token = NULL, reset_expiry = NULL WHERE id = $2', [hashedPassword, user.id]);

    res.json({ message: 'Password successfully reset' });
  } catch (e) { res.status(400).json({ error: 'Token expired or invalid' }); }
});

// Protect all routes below
app.use('/api', authenticateToken);

// ── CATEGORIES ───────────────────────────────────────────────────────────────
app.get('/api/categories', async (req, res) => {
  try {
    const categories = await all('SELECT * FROM categories WHERE user_id = $1 ORDER BY type ASC, name ASC', [req.user.id]);
    res.json(categories);
  } catch (e) { fail(res, e); }
});

app.post('/api/categories', async (req, res) => {
  const missing = required(req.body, ['name', 'type']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = await run(
      `INSERT INTO categories (user_id, name, type, color) VALUES ($1, $2, $3, $4) RETURNING *`,
      [req.user.id, req.body.name, req.body.type, req.body.color || '#2563eb']
    );
    res.status(201).json(info);
  } catch (e) { fail(res, e); }
});

app.delete('/api/categories/:id', async (req, res) => {
  try {
    await run('DELETE FROM categories WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.status(204).end();
  } catch (e) { fail(res, e); }
});

// ── ACCOUNTS ─────────────────────────────────────────────────────────────────
const mapAccount = (a) => ({ ...a, opening_balance: fromPaise(a.opening_balance), credit_limit: a.credit_limit != null ? fromPaise(a.credit_limit) : null });

app.get('/api/accounts', async (req, res) => {
  try {
    const accounts = await all('SELECT * FROM accounts WHERE user_id = $1 ORDER BY id ASC', [req.user.id]);
    const result = [];
    for (const a of accounts) {
      const inc = (await get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=$1 AND type=$2', [a.id, 'income']))?.t || 0;
      const exp = (await get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=$1 AND type=$2', [a.id, 'expense']))?.t || 0;
      const trOut = (await get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=$1 AND type=$2', [a.id, 'transfer']))?.t || 0;
      // For transfers, the income side is recorded as type='transfer' on the receiving account?
      // Actually, if a transfer occurs, we can just insert 2 rows: one expense on account A, one income on account B. So type is just income/expense.
      // We will handle transfers via standard income/expense but with a linked_transaction_id.
      
      const lentOut = (await get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=$1 AND type=$2', [a.id, 'lent']))?.t || 0;
      const borrowedIn = (await get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=$1 AND type=$2', [a.id, 'borrowed']))?.t || 0;
      
      const repIn = (await get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=$1 AND b.type=$2`, [a.id, 'lent']))?.t || 0;
      const repOut = (await get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=$1 AND b.type=$2`, [a.id, 'borrowed']))?.t || 0;

      const balance = Number(a.opening_balance) + Number(inc) - Number(exp) - Number(lentOut) + Number(borrowedIn) + Number(repIn) - Number(repOut);
      
      let utilised = null;
      if (a.type === 'credit_card' && a.credit_limit != null) {
        utilised = Number(exp) - Number(inc);
      }
      result.push({ ...mapAccount(a), current_balance: fromPaise(balance), utilised: utilised != null ? fromPaise(utilised) : null });
    }
    res.json(result);
  } catch (e) { fail(res, e); }
});

app.post('/api/accounts', async (req, res) => {
  const missing = required(req.body, ['name', 'type']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const row = await run(
      `INSERT INTO accounts (user_id, name, type, opening_balance, credit_limit, color) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.id, req.body.name, req.body.type, toPaise(req.body.opening_balance), req.body.type === 'credit_card' ? toPaise(req.body.credit_limit) : null, req.body.color || '#2563eb']
    );
    res.status(201).json(mapAccount(row));
  } catch (e) { fail(res, e); }
});

app.put('/api/accounts/:id', async (req, res) => {
  try {
    const row = await run(
      `UPDATE accounts SET name=$1, type=$2, opening_balance=$3, credit_limit=$4, color=$5 WHERE id=$6 AND user_id=$7 RETURNING *`,
      [req.body.name, req.body.type, toPaise(req.body.opening_balance), req.body.type === 'credit_card' ? toPaise(req.body.credit_limit) : null, req.body.color || '#2563eb', req.params.id, req.user.id]
    );
    res.json(mapAccount(row));
  } catch (e) { fail(res, e); }
});

app.delete('/api/accounts/:id', async (req, res) => {
  try {
    const txnCount = (await get('SELECT COUNT(*) as c FROM transactions WHERE account_id = $1 AND user_id = $2', [req.params.id, req.user.id]))?.c || 0;
    if (txnCount > 0) return res.status(400).json({ error: 'Cannot delete account with transactions. Reassign them first.' });
    await run('DELETE FROM accounts WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.status(204).end();
  } catch (e) { fail(res, e); }
});

// ── TRANSACTIONS ─────────────────────────────────────────────────────────────
app.get('/api/transactions', async (req, res) => {
  try {
    const { type, account_id, search } = req.query;
    const params = [req.user.id];
    let pIdx = 2;
    let tCond = '';
    let bCond = '';
    let rCond = '';

    if (type && ['income','expense'].includes(type)) { 
      tCond += ` AND t.type = $${pIdx}`; 
      bCond += ` AND (CASE WHEN b.type='lent' THEN 'expense' ELSE 'income' END) = $${pIdx}`; 
      rCond += ` AND (CASE WHEN b.type='lent' THEN 'income' ELSE 'expense' END) = $${pIdx}`; 
      params.push(type); pIdx++;
    }
    if (account_id) { 
      tCond += ` AND t.account_id = $${pIdx}`; 
      bCond += ` AND b.account_id = $${pIdx}`; 
      rCond += ` AND r.account_id = $${pIdx}`; 
      params.push(account_id); pIdx++;
    }
    if (search) {
      const searchStr = `%${search}%`;
      tCond += ` AND (t.category ILIKE $${pIdx} OR t.description ILIKE $${pIdx} OR t.tags ILIKE $${pIdx})`;
      bCond += ` AND (b.person_name ILIKE $${pIdx} OR b.note ILIKE $${pIdx})`;
      rCond += ` AND (b.person_name ILIKE $${pIdx})`;
      params.push(searchStr); pIdx++;
    }

    const sql = `
      SELECT 'transaction' as source, t.id, t.type, t.amount, t.deductions, t.category, t.description, t.date, t.account_id, t.tags, a.name as account_name 
      FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id
      WHERE t.user_id = $1 ${tCond}
      UNION ALL
      SELECT 'balance' as source, b.id, CASE WHEN b.type='lent' THEN 'expense' ELSE 'income' END as type, b.amount, 0 as deductions, 'Loan Principal' as category, 'Loan to ' || b.person_name as description, b.date, b.account_id, '' as tags, a.name as account_name
      FROM balances b LEFT JOIN accounts a ON b.account_id = a.id
      WHERE b.user_id = $1 AND b.account_id IS NOT NULL ${bCond}
      UNION ALL
      SELECT 'repayment' as source, r.id, CASE WHEN b.type='lent' THEN 'income' ELSE 'expense' END as type, r.amount, 0 as deductions, 'Loan Repayment' as category, 'Repayment from ' || b.person_name as description, r.date, r.account_id, '' as tags, a.name as account_name
      FROM repayments r JOIN balances b ON r.balance_id = b.id LEFT JOIN accounts a ON r.account_id = a.id
      WHERE r.user_id = $1 AND r.account_id IS NOT NULL ${rCond}
      ORDER BY date DESC, id DESC
    `;

    const txns = await all(sql, params);
    res.json(txns.map(t => ({
      ...t,
      original_id: t.id,
      id: t.source === 'transaction' ? t.id : `${t.source}_${t.id}`,
      amount: fromPaise(t.amount),
      deductions: fromPaise(t.deductions)
    })));
  } catch (e) { fail(res, e); }
});

app.post('/api/transactions', async (req, res) => {
  const missing = required(req.body, ['type', 'amount', 'category', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const amtPaise = toPaise(req.body.amount);
    if (req.body.account_id && req.body.type === 'expense') {
      const acct = await get('SELECT * FROM accounts WHERE id = $1 AND user_id = $2', [req.body.account_id, req.user.id]);
      if (acct && acct.type === 'credit_card' && acct.credit_limit != null) {
        const used = (await get('SELECT COALESCE(SUM(CASE WHEN type=\'expense\' THEN amount ELSE -amount END),0) as u FROM transactions WHERE account_id=$1', [acct.id]))?.u || 0;
        if (Number(used) + amtPaise > Number(acct.credit_limit)) {
          return res.status(400).json({ error: `Credit limit exceeded! Available: ₹${fromPaise(Number(acct.credit_limit) - Number(used))}` });
        }
      }
    }
    const info = await run(
      `INSERT INTO transactions (user_id, type, amount, deductions, category, description, date, account_id, tags) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
      [req.user.id, req.body.type, amtPaise, toPaise(req.body.deductions), req.body.category, req.body.description || '', req.body.date, req.body.account_id || null, req.body.tags || '']
    );
    const row = await get('SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id WHERE t.id = $1', [info.id]);
    res.status(201).json({ ...row, source: 'transaction', amount: fromPaise(row.amount), deductions: fromPaise(row.deductions) });
  } catch (e) { fail(res, e); }
});

app.put('/api/transactions/:id', async (req, res) => {
  try {
    const amtPaise = toPaise(req.body.amount);
    await run(`UPDATE transactions SET type=$1, amount=$2, deductions=$3, category=$4, description=$5, date=$6, account_id=$7, tags=$8 WHERE id=$9 AND user_id=$10 RETURNING *`,
      [req.body.type, amtPaise, toPaise(req.body.deductions), req.body.category, req.body.description || '', req.body.date, req.body.account_id || null, req.body.tags || '', req.params.id, req.user.id]);
    const row = await get('SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id WHERE t.id = $1', [req.params.id]);
    res.json({ ...row, source: 'transaction', amount: fromPaise(row.amount), deductions: fromPaise(row.deductions) });
  } catch (e) { fail(res, e); }
});

app.delete('/api/transactions/:id', async (req, res) => {
  try {
    await run('DELETE FROM transactions WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.status(204).end();
  } catch (e) { fail(res, e); }
});

// ── BUDGETS ──────────────────────────────────────────────────────────────────
const mapBudget = (b) => ({ ...b, limit_amount: fromPaise(b.limit_amount) });

app.get('/api/budgets/plan', async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const plan = await get('SELECT expected_income FROM monthly_plans WHERE user_id = $1 AND month = $2', [req.user.id, month]);
    res.json({ expected_income: plan ? fromPaise(plan.expected_income) : 0 });
  } catch (e) { fail(res, e); }
});

app.post('/api/budgets/plan', async (req, res) => {
  try {
    const month = req.body.month || new Date().toISOString().slice(0, 7);
    const amtPaise = toPaise(req.body.expected_income);
    await run(`INSERT INTO monthly_plans (user_id, month, expected_income) VALUES ($1, $2, $3) ON CONFLICT (user_id, month) DO UPDATE SET expected_income = EXCLUDED.expected_income`,
      [req.user.id, month, amtPaise]);
    res.json({ expected_income: fromPaise(amtPaise) });
  } catch (e) { fail(res, e); }
});

app.get('/api/budgets', async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);
    const budgets = await all('SELECT * FROM budgets WHERE user_id = $1 AND month = $2 ORDER BY category', [req.user.id, month]);
    const spending = await all(`SELECT LOWER(category) as lc, COALESCE(SUM(amount - deductions),0) AS spent FROM transactions WHERE user_id = $1 AND type='expense' AND SUBSTR(date, 1, 7) = $2 AND linked_transaction_id IS NULL GROUP BY LOWER(category)`, [req.user.id, month]);
    const spentMap = Object.fromEntries(spending.map(r => [r.lc, r.spent]));
    res.json(budgets.map(b => {
      const spent = spentMap[(b.category||'').toLowerCase()] || 0;
      return { ...mapBudget(b), spent: fromPaise(spent), remaining: fromPaise(b.limit_amount - spent), percent: b.limit_amount ? Math.round((spent / b.limit_amount) * 100) : 0 };
    }));
  } catch (e) { fail(res, e); }
});

app.post('/api/budgets', async (req, res) => {
  try {
    const info = await run(`INSERT INTO budgets (user_id, month, category, limit_amount) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id, month, category) DO UPDATE SET limit_amount = EXCLUDED.limit_amount RETURNING *`,
      [req.user.id, req.body.month, req.body.category, toPaise(req.body.limit_amount)]);
    res.status(201).json(mapBudget(info));
  } catch (e) { fail(res, e); }
});

app.delete('/api/budgets/:id', async (req, res) => { 
  await run('DELETE FROM budgets WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]); 
  res.status(204).end(); 
});

// SIPs
const mapSip = (s) => ({ ...s, amount: fromPaise(s.amount) });

app.get('/api/sips', async (req, res) => {
  const sips = await all('SELECT * FROM sips WHERE user_id = $1 ORDER BY id ASC', [req.user.id]);
  res.json(sips.map(mapSip));
});

app.put('/api/sips/bulk', async (req, res) => {
  const sips = Array.isArray(req.body.sips) ? req.body.sips : [];
  if (!sips.length) return res.status(422).json({ error: 'At least one SIP is required' });
  try {
    const existing = (await all('SELECT id FROM sips WHERE user_id = $1', [req.user.id])).map(s => s.id);
    const newIds = [];
    
    for (let index = 0; index < sips.length; index++) {
      const sip = sips[index];
      const name = (sip.name || `SIP ${index + 1}`).trim();
      const amount = toPaise(sip.amount);
      const debit_day = Math.min(31, Math.max(1, Number(sip.debit_day || sip.date || 1)));
      const active = sip.active === false || sip.active === 0 ? 0 : 1;
      
      if (sip.id && existing.includes(sip.id)) {
        await run('UPDATE sips SET name=$1, amount=$2, debit_day=$3, active=$4 WHERE id=$5 AND user_id=$6', [name, amount, debit_day, active, sip.id, req.user.id]);
        newIds.push(sip.id);
      } else {
        const info = await run(
          `INSERT INTO sips (user_id, name, amount, debit_day, active) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [req.user.id, name, amount, debit_day, active]
        );
        newIds.push(info.id);
      }
    }
    
    const toDelete = existing.filter(id => !newIds.includes(id));
    if (toDelete.length) {
      const placeholders = toDelete.map((_, i) => `$${i+1}`).join(',');
      await all(`DELETE FROM sips WHERE id IN (${placeholders}) AND user_id = $${toDelete.length + 1}`, [...toDelete, req.user.id]);
    }
    
    const result = await all('SELECT * FROM sips WHERE user_id = $1 ORDER BY id ASC', [req.user.id]);
    res.json(result.map(mapSip));
  } catch (error) { fail(res, error); }
});

// ── GOALS ────────────────────────────────────────────────────────────────────
const mapGoal = (g) => ({ ...g, target_amount: fromPaise(g.target_amount), current_amount: fromPaise(g.current_amount) });

app.get('/api/goals', async (req, res) => {
  const goals = await all('SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY target_date ASC, id DESC', [req.user.id]);
  res.json(goals.map(mapGoal));
});

app.post('/api/goals', async (req, res) => {
  try {
    const info = await run(`INSERT INTO savings_goals (user_id, name, target_amount, current_amount, target_date) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, req.body.name, toPaise(req.body.target_amount), toPaise(req.body.current_amount), req.body.target_date]);
    if (toPaise(req.body.current_amount) > 0) {
      await run('INSERT INTO goal_transactions (user_id, goal_id, amount, date) VALUES ($1, $2, $3, $4)', [req.user.id, info.id, toPaise(req.body.current_amount), new Date().toISOString().slice(0,10)]);
    }
    res.status(201).json(mapGoal(info));
  } catch (e) { fail(res, e); }
});

app.post('/api/goals/:id/add-saving', async (req, res) => {
  try {
    const amt = toPaise(req.body.amount);
    await run('UPDATE savings_goals SET current_amount = current_amount + $1 WHERE id = $2 AND user_id = $3', [amt, req.params.id, req.user.id]);
    await run('INSERT INTO goal_transactions (user_id, goal_id, amount, date) VALUES ($1, $2, $3, $4)', [req.user.id, req.params.id, amt, new Date().toISOString().slice(0,10)]);
    const goal = await get('SELECT * FROM savings_goals WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json(mapGoal(goal));
  } catch (e) { fail(res, e); }
});

app.delete('/api/goals/:id', async (req, res) => { 
  await run('DELETE FROM savings_goals WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]); 
  res.status(204).end(); 
});

// ── INVESTMENTS ──────────────────────────────────────────────────────────────
const mapInvestment = (row) => {
  const pnl = Number(row.current_value) - Number(row.invested_amount);
  let cagr = null;
  if (row.purchase_date && row.invested_amount > 0) {
    const years = (new Date() - new Date(row.purchase_date)) / (1000*60*60*24*365.25);
    if (years >= 1) cagr = (Math.pow(row.current_value / row.invested_amount, 1 / years) - 1) * 100;
  }
  return { ...row, invested_amount: fromPaise(row.invested_amount), current_value: fromPaise(row.current_value), pnl: fromPaise(pnl), returns_percent: row.invested_amount ? (pnl / row.invested_amount) * 100 : 0, cagr_percent: cagr };
};

app.get('/api/investments', async (req, res) => {
  const invs = await all('SELECT * FROM investments WHERE user_id = $1 ORDER BY id DESC', [req.user.id]);
  res.json(invs.map(mapInvestment));
});

app.post('/api/investments', async (req, res) => {
  try {
    const info = await run(`INSERT INTO investments (user_id, type, name, invested_amount, current_value, purchase_date) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.id, req.body.type, req.body.name, toPaise(req.body.invested_amount), toPaise(req.body.current_value), req.body.purchase_date || null]);
    res.status(201).json(mapInvestment(info));
  } catch (e) { fail(res, e); }
});

app.delete('/api/investments/:id', async (req, res) => { 
  await run('DELETE FROM investments WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]); 
  res.status(204).end(); 
});

// ── BALANCES (LOANS) ─────────────────────────────────────────────────────────
const mapBalance = (b, reps) => {
  const totalRepaid = reps.filter(r => r.balance_id === b.id).reduce((s, r) => s + Number(r.amount), 0);
  let interest = 0;
  if (b.interest_rate > 0) {
    const days = (new Date() - new Date(b.date)) / (1000*60*60*24);
    interest = Number(b.amount) * (Number(b.interest_rate) / 100) * (Math.max(0, days) / 365.25);
  }
  const remaining = Math.max(0, Number(b.amount) + interest - totalRepaid);
  return { ...b, amount: fromPaise(b.amount), interest_accrued: fromPaise(interest), total_repaid: fromPaise(totalRepaid), remaining: fromPaise(remaining),
    overdue: !b.settled && b.due_date < new Date().toISOString().slice(0,10),
    repayments: reps.filter(r => r.balance_id === b.id).map(r => ({ ...r, amount: fromPaise(r.amount) })) };
};

app.get('/api/balances', async (req, res) => {
  try {
    const rows = await all('SELECT * FROM balances WHERE user_id = $1 ORDER BY settled ASC, due_date ASC, id DESC', [req.user.id]);
    const reps = await all('SELECT * FROM repayments WHERE user_id = $1 ORDER BY date DESC', [req.user.id]);
    res.json(rows.map(r => mapBalance(r, reps)));
  } catch (e) { fail(res, e); }
});

app.post('/api/balances', async (req, res) => {
  try {
    const info = await run(`INSERT INTO balances (user_id, type, person_name, amount, date, due_date, note, settled, interest_rate, account_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [req.user.id, req.body.type, req.body.person_name, toPaise(req.body.amount), req.body.date, req.body.due_date, req.body.note || '', req.body.settled ? 1 : 0, Number(req.body.interest_rate || 0), req.body.account_id || null]);
    const reps = await all('SELECT * FROM repayments WHERE user_id = $1 ORDER BY date DESC', [req.user.id]);
    res.status(201).json(mapBalance(info, reps));
  } catch (e) { fail(res, e); }
});

app.post('/api/balances/:id/repay', async (req, res) => {
  try {
    await run('INSERT INTO repayments (user_id, balance_id, amount, date, account_id) VALUES ($1, $2, $3, $4, $5)', [req.user.id, req.params.id, toPaise(req.body.amount), req.body.date, req.body.account_id || null]);
    const bal = await get('SELECT * FROM balances WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    const reps = await all('SELECT * FROM repayments WHERE user_id = $1 ORDER BY date DESC', [req.user.id]);
    res.json(mapBalance(bal, reps));
  } catch (e) { fail(res, e); }
});

app.patch('/api/balances/:id/settle', async (req, res) => {
  try {
    await run('UPDATE balances SET settled = $1 WHERE id = $2 AND user_id = $3', [req.body.settled === false ? 0 : 1, req.params.id, req.user.id]);
    const bal = await get('SELECT * FROM balances WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    const reps = await all('SELECT * FROM repayments WHERE user_id = $1 ORDER BY date DESC', [req.user.id]);
    res.json(mapBalance(bal, reps));
  } catch (e) { fail(res, e); }
});

app.delete('/api/balances/:id', async (req, res) => { 
  await run('DELETE FROM balances WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]); 
  res.status(204).end(); 
});

// ── DASHBOARD ────────────────────────────────────────────────────────────────
app.get('/api/dashboard', async (req, res) => {
  try {
    const now = new Date();
    const thisMonth = now.toISOString().slice(0, 7);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);
    const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().slice(0, 7);

    const totals = await get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS total_income, COALESCE(SUM(CASE WHEN type='expense' THEN amount - deductions ELSE 0 END),0) AS total_expense FROM transactions WHERE user_id = $1 AND linked_transaction_id IS NULL`, [req.user.id]);

    const monthlyData = async (m) => {
      const r = await get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount - deductions ELSE 0 END),0) AS expense FROM transactions WHERE user_id = $1 AND SUBSTR(date, 1, 7) = $2 AND linked_transaction_id IS NULL`, [req.user.id, m]);
      return { month: m, income: fromPaise(r.income), expense: fromPaise(r.expense) };
    };

    const past3 = await get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount - deductions ELSE 0 END),0) AS expense FROM transactions WHERE user_id = $1 AND SUBSTR(date, 1, 7) >= $2 AND linked_transaction_id IS NULL`, [req.user.id, threeMonthsAgo]);

    const monthly = (await all(`SELECT SUBSTR(date, 1, 7) AS month, COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount - deductions ELSE 0 END),0) AS expense FROM transactions WHERE user_id = $1 AND linked_transaction_id IS NULL GROUP BY month ORDER BY month DESC LIMIT 6`, [req.user.id])).reverse();

    const expenseByCategory = await all(`SELECT LOWER(category) as category_name, COALESCE(SUM(amount - deductions),0) AS total FROM transactions WHERE user_id = $1 AND type='expense' AND linked_transaction_id IS NULL GROUP BY LOWER(category) ORDER BY total DESC`, [req.user.id]);

    const investment = await get('SELECT COALESCE(SUM(current_value),0) AS total_value, COALESCE(SUM(invested_amount),0) AS total_invested FROM investments WHERE user_id = $1', [req.user.id]);
    const sip = await get('SELECT COALESCE(SUM(amount),0) AS total FROM sips WHERE user_id = $1 AND active = 1', [req.user.id]);
    const goals = await all('SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY target_date ASC LIMIT 4', [req.user.id]);
    const totalSaved = (await get('SELECT COALESCE(SUM(current_amount),0) as total FROM savings_goals WHERE user_id = $1', [req.user.id])).total;

    const bals = await all('SELECT * FROM balances WHERE user_id = $1', [req.user.id]);
    const reps = await all('SELECT * FROM repayments WHERE user_id = $1', [req.user.id]);
    let pending_lent = 0, pending_borrowed = 0, overdue_count = 0;

    bals.forEach(b => {
      const mb = mapBalance(b, reps);
      if (!b.settled) {
        const totalRepaidPaise = reps.filter(r => r.balance_id === b.id).reduce((s, r) => s + Number(r.amount), 0);
        let interestPaise = 0;
        if (b.interest_rate > 0) {
          const days = (new Date() - new Date(b.date)) / (1000*60*60*24);
          interestPaise = Number(b.amount) * (Number(b.interest_rate) / 100) * (Math.max(0, days) / 365.25);
        }
        const remainingPaise = Math.max(0, Number(b.amount) + interestPaise - totalRepaidPaise);

        if (b.type === 'lent') pending_lent += remainingPaise;
        if (b.type === 'borrowed') pending_borrowed += remainingPaise;
        if (mb.overdue) overdue_count++;
      }
    });

    const accounts = await all('SELECT * FROM accounts WHERE user_id = $1', [req.user.id]);
    let totalAccountBalances = 0;
    for (const a of accounts) {
      const inc = (await get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=$1 AND type=$2', [a.id, 'income']))?.t || 0;
      const exp = (await get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=$1 AND type=$2', [a.id, 'expense']))?.t || 0;
      const lentOut = (await get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=$1 AND type=$2', [a.id, 'lent']))?.t || 0;
      const borrowedIn = (await get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=$1 AND type=$2', [a.id, 'borrowed']))?.t || 0;
      const repIn = (await get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=$1 AND b.type=$2`, [a.id, 'lent']))?.t || 0;
      const repOut = (await get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=$1 AND b.type=$2`, [a.id, 'borrowed']))?.t || 0;
      totalAccountBalances += Number(a.opening_balance) + Number(inc) - Number(exp) - Number(lentOut) + Number(borrowedIn) + Number(repIn) - Number(repOut);
    }

    const netBalance = totalAccountBalances;
    const balanceAfterInvestment = netBalance - Number(investment.total_invested) - Number(totalSaved);

    res.json({
      total_income: fromPaise(totals.total_income),
      total_expense: fromPaise(totals.total_expense),
      net_balance: fromPaise(netBalance),
      balance_after_investment: fromPaise(balanceAfterInvestment),
      investment_value: fromPaise(investment.total_value),
      total_invested: fromPaise(investment.total_invested),
      sip_monthly_total: fromPaise(sip.total),
      this_month: await monthlyData(thisMonth),
      last_month: await monthlyData(lastMonth),
      past_3_months: { income: fromPaise(past3.income), expense: fromPaise(past3.expense) },
      monthly: monthly.map(m => ({ ...m, income: fromPaise(m.income), expense: fromPaise(m.expense) })),
      expenseByCategory: expenseByCategory.map(e => ({ category: e.category_name, total: fromPaise(e.total) })),
      goals: goals.map(mapGoal),
      outstanding_balances: { pending_lent: fromPaise(pending_lent), pending_borrowed: fromPaise(pending_borrowed), overdue_count }
    });
  } catch (e) { fail(res, e); }
});

app.listen(PORT, () => console.log(`Capital Compass API running on http://localhost:${PORT}`));
