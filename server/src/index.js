import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { all, get, run } from './db.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json());
app.use(morgan('dev'));

const toPaise = (v) => Math.round(Number(v || 0) * 100);
const fromPaise = (v) => Math.round(Number(v || 0)) / 100;
const required = (body, fields) => fields.filter((f) => body[f] === undefined || body[f] === '');
const fail = (res, err) => res.status(400).json({ error: err?.message || 'Something went wrong' });

app.get('/api/health', (_req, res) => res.json({ ok: true }));

// ── ACCOUNTS ─────────────────────────────────────────────────────────────────
const mapAccount = (a) => ({ ...a, opening_balance: fromPaise(a.opening_balance), credit_limit: a.credit_limit != null ? fromPaise(a.credit_limit) : null });

app.get('/api/accounts', (_req, res) => {
  const accounts = all('SELECT * FROM accounts ORDER BY id ASC');
  const result = accounts.map(a => {
    const inc = get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=? AND type=\'income\'', [a.id])?.t || 0;
    const exp = get('SELECT COALESCE(SUM(amount),0) as t FROM transactions WHERE account_id=? AND type=\'expense\'', [a.id])?.t || 0;
    
    const lentOut = get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=? AND type=\'lent\'', [a.id])?.t || 0;
    const borrowedIn = get('SELECT COALESCE(SUM(amount),0) as t FROM balances WHERE account_id=? AND type=\'borrowed\'', [a.id])?.t || 0;
    
    const repIn = get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=? AND b.type='lent'`, [a.id])?.t || 0;
    const repOut = get(`SELECT COALESCE(SUM(r.amount),0) as t FROM repayments r JOIN balances b ON r.balance_id = b.id WHERE r.account_id=? AND b.type='borrowed'`, [a.id])?.t || 0;

    const balance = a.opening_balance + inc - exp - lentOut + borrowedIn + repIn - repOut;
    
    let utilised = null;
    if (a.type === 'credit_card' && a.credit_limit != null) {
      utilised = exp - inc; // Simplified: ignores loans/borrowings on CC for now as it's rare
    }
    return { ...mapAccount(a), current_balance: fromPaise(balance), utilised: utilised != null ? fromPaise(utilised) : null };
  });
  res.json(result);
});

app.post('/api/accounts', (req, res) => {
  const missing = required(req.body, ['name', 'type']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO accounts (name, type, opening_balance, credit_limit, color) VALUES (@name, @type, @opening_balance, @credit_limit, @color)`,
      { ...req.body, opening_balance: toPaise(req.body.opening_balance), credit_limit: req.body.type === 'credit_card' ? toPaise(req.body.credit_limit) : null, color: req.body.color || '#2563eb' }
    );
    res.status(201).json(mapAccount(get('SELECT * FROM accounts WHERE id = ?', [info.lastInsertRowid])));
  } catch (e) { fail(res, e); }
});

app.put('/api/accounts/:id', (req, res) => {
  const missing = required(req.body, ['name', 'type']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE accounts SET name=@name, type=@type, opening_balance=@opening_balance, credit_limit=@credit_limit, color=@color WHERE id=@id`,
      { ...req.body, id: req.params.id, opening_balance: toPaise(req.body.opening_balance), credit_limit: req.body.type === 'credit_card' ? toPaise(req.body.credit_limit) : null, color: req.body.color || '#2563eb' });
    res.json(mapAccount(get('SELECT * FROM accounts WHERE id = ?', [req.params.id])));
  } catch (e) { fail(res, e); }
});

app.delete('/api/accounts/:id', (req, res) => {
  const txnCount = get('SELECT COUNT(*) as c FROM transactions WHERE account_id = ?', [req.params.id])?.c || 0;
  if (txnCount > 0) return res.status(400).json({ error: 'Cannot delete account with transactions. Reassign them first.' });
  run('DELETE FROM accounts WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

// ── TRANSACTIONS ─────────────────────────────────────────────────────────────
const mapTxn = (t) => ({ ...t, amount: fromPaise(t.amount), deductions: fromPaise(t.deductions) });

app.get('/api/transactions', (req, res) => {
  const { type, account_id } = req.query;
  let sql = 'SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id';
  const conds = [];
  const params = {};
  if (type && ['income','expense'].includes(type)) { conds.push('t.type = @type'); params.type = type; }
  if (account_id) { conds.push('t.account_id = @account_id'); params.account_id = account_id; }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ' ORDER BY t.date DESC, t.id DESC';
  res.json(all(sql, params).map(mapTxn));
});

app.post('/api/transactions', (req, res) => {
  const missing = required(req.body, ['type', 'amount', 'category', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const amtPaise = toPaise(req.body.amount);
    // Credit card limit check
    if (req.body.account_id && req.body.type === 'expense') {
      const acct = get('SELECT * FROM accounts WHERE id = ?', [req.body.account_id]);
      if (acct && acct.type === 'credit_card' && acct.credit_limit != null) {
        const used = get('SELECT COALESCE(SUM(CASE WHEN type=\'expense\' THEN amount ELSE -amount END),0) as u FROM transactions WHERE account_id=?', [acct.id])?.u || 0;
        if (used + amtPaise > acct.credit_limit) {
          return res.status(400).json({ error: `Credit limit exceeded! Available: ₹${fromPaise(acct.credit_limit - used)}` });
        }
      }
    }
    const info = run(
      `INSERT INTO transactions (type, amount, deductions, category, description, date, account_id, tags) VALUES (@type, @amount, @deductions, @category, @description, @date, @account_id, @tags)`,
      { ...req.body, amount: amtPaise, deductions: toPaise(req.body.deductions), description: req.body.description || '', account_id: req.body.account_id || null, tags: req.body.tags || '' }
    );
    const row = get('SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id WHERE t.id = ?', [info.lastInsertRowid]);
    res.status(201).json(mapTxn(row));
  } catch (e) { fail(res, e); }
});

app.put('/api/transactions/:id', (req, res) => {
  const missing = required(req.body, ['type', 'amount', 'category', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE transactions SET type=@type, amount=@amount, deductions=@deductions, category=@category, description=@description, date=@date, account_id=@account_id, tags=@tags WHERE id=@id`,
      { ...req.body, id: req.params.id, amount: toPaise(req.body.amount), deductions: toPaise(req.body.deductions), description: req.body.description || '', account_id: req.body.account_id || null, tags: req.body.tags || '' });
    const row = get('SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id WHERE t.id = ?', [req.params.id]);
    res.json(mapTxn(row));
  } catch (e) { fail(res, e); }
});

app.delete('/api/transactions/:id', (req, res) => {
  run('DELETE FROM transactions WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

// ── BUDGETS ──────────────────────────────────────────────────────────────────
const mapBudget = (b) => ({ ...b, limit_amount: fromPaise(b.limit_amount) });

app.get('/api/budgets', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const budgets = all('SELECT * FROM budgets WHERE month = @month ORDER BY category', { month });
  const spending = all(`SELECT category, COALESCE(SUM(amount),0) AS spent FROM transactions WHERE type='expense' AND substr(date,1,7)=@month GROUP BY category`, { month });
  const spentMap = Object.fromEntries(spending.map(r => [r.category, r.spent]));
  res.json(budgets.map(b => {
    const spent = spentMap[b.category] || 0;
    return { ...mapBudget(b), spent: fromPaise(spent), remaining: fromPaise(b.limit_amount - spent), percent: b.limit_amount ? Math.round((spent / b.limit_amount) * 100) : 0 };
  }));
});

app.post('/api/budgets', (req, res) => {
  const missing = required(req.body, ['month', 'category', 'limit_amount']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = run(`INSERT INTO budgets (month, category, limit_amount) VALUES (@month, @category, @limit_amount) ON CONFLICT(month, category) DO UPDATE SET limit_amount = excluded.limit_amount`,
      { ...req.body, limit_amount: toPaise(req.body.limit_amount) });
    const row = get('SELECT * FROM budgets WHERE month = @month AND category = @category', req.body);
    res.status(info.lastInsertRowid ? 201 : 200).json(mapBudget(row));
  } catch (e) { fail(res, e); }
});

app.put('/api/budgets/:id', (req, res) => {
  const missing = required(req.body, ['month', 'category', 'limit_amount']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE budgets SET month=@month, category=@category, limit_amount=@limit_amount WHERE id=@id`,
      { ...req.body, id: req.params.id, limit_amount: toPaise(req.body.limit_amount) });
    res.json(mapBudget(get('SELECT * FROM budgets WHERE id = ?', [req.params.id])));
  } catch (e) { fail(res, e); }
});

app.delete('/api/budgets/:id', (req, res) => { run('DELETE FROM budgets WHERE id = ?', [req.params.id]); res.status(204).end(); });

// SIPs
const mapSip = (s) => ({ ...s, amount: fromPaise(s.amount) });

app.get('/api/sips', (_req, res) => {
  res.json(all('SELECT * FROM sips ORDER BY id ASC').map(mapSip));
});

app.post('/api/sips', (req, res) => {
  const missing = required(req.body, ['name', 'amount', 'debit_day']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO sips (name, amount, debit_day, active)
       VALUES (@name, @amount, @debit_day, @active)`,
      {
        name: req.body.name.trim(),
        amount: toPaise(req.body.amount),
        debit_day: Number(req.body.debit_day),
        active: req.body.active === false ? 0 : 1,
      },
    );
    res.status(201).json(mapSip(get('SELECT * FROM sips WHERE id = ?', [info.lastInsertRowid])));
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/sips/bulk', (req, res) => {
  const sips = Array.isArray(req.body.sips) ? req.body.sips : [];
  if (!sips.length) return res.status(422).json({ error: 'At least one SIP is required' });
  try {
    run('DELETE FROM sips');
    sips.forEach((sip, index) => {
      run(
        `INSERT INTO sips (name, amount, debit_day, active)
         VALUES (@name, @amount, @debit_day, @active)`,
        {
          name: (sip.name || `SIP ${index + 1}`).trim(),
          amount: toPaise(sip.amount),
          debit_day: Math.min(31, Math.max(1, Number(sip.debit_day || sip.date || 1))),
          active: sip.active === false || sip.active === 0 ? 0 : 1,
        },
      );
    });
    res.json(all('SELECT * FROM sips ORDER BY id ASC').map(mapSip));
  } catch (error) {
    fail(res, error);
  }
});

app.delete('/api/sips/:id', (req, res) => {
  run('DELETE FROM sips WHERE id = ?', [req.params.id]);
  res.status(204).end();
});
// ── GOALS ────────────────────────────────────────────────────────────────────
const mapGoal = (g) => ({ ...g, target_amount: fromPaise(g.target_amount), current_amount: fromPaise(g.current_amount) });

app.get('/api/goals', (_req, res) => res.json(all('SELECT * FROM savings_goals ORDER BY target_date ASC, id DESC').map(mapGoal)));

app.post('/api/goals', (req, res) => {
  const missing = required(req.body, ['name', 'target_amount', 'current_amount', 'target_date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = run(`INSERT INTO savings_goals (name, target_amount, current_amount, target_date) VALUES (@name, @target_amount, @current_amount, @target_date)`,
      { ...req.body, target_amount: toPaise(req.body.target_amount), current_amount: toPaise(req.body.current_amount) });
    if (toPaise(req.body.current_amount) > 0) run('INSERT INTO goal_transactions (goal_id, amount, date) VALUES (@id, @amt, @dt)', { id: info.lastInsertRowid, amt: toPaise(req.body.current_amount), dt: new Date().toISOString().slice(0,10) });
    res.status(201).json(mapGoal(get('SELECT * FROM savings_goals WHERE id = ?', [info.lastInsertRowid])));
  } catch (e) { fail(res, e); }
});

app.put('/api/goals/:id', (req, res) => {
  const missing = required(req.body, ['name', 'target_amount', 'current_amount', 'target_date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE savings_goals SET name=@name, target_amount=@target_amount, current_amount=@current_amount, target_date=@target_date WHERE id=@id`,
      { ...req.body, id: req.params.id, target_amount: toPaise(req.body.target_amount), current_amount: toPaise(req.body.current_amount) });
    res.json(mapGoal(get('SELECT * FROM savings_goals WHERE id = ?', [req.params.id])));
  } catch (e) { fail(res, e); }
});

app.post('/api/goals/:id/add-saving', (req, res) => {
  try {
    const amt = toPaise(req.body.amount);
    run('UPDATE savings_goals SET current_amount = current_amount + @amount WHERE id = @id', { id: req.params.id, amount: amt });
    run('INSERT INTO goal_transactions (goal_id, amount, date) VALUES (@id, @amt, @dt)', { id: req.params.id, amt, dt: new Date().toISOString().slice(0,10) });
    res.json(mapGoal(get('SELECT * FROM savings_goals WHERE id = ?', [req.params.id])));
  } catch (e) { fail(res, e); }
});

app.delete('/api/goals/:id', (req, res) => { run('DELETE FROM savings_goals WHERE id = ?', [req.params.id]); res.status(204).end(); });

// ── INVESTMENTS ──────────────────────────────────────────────────────────────
const mapInvestment = (row) => {
  const pnl = row.current_value - row.invested_amount;
  let cagr = null;
  if (row.purchase_date && row.invested_amount > 0) {
    const years = (new Date() - new Date(row.purchase_date)) / (1000*60*60*24*365.25);
    if (years >= 1) cagr = (Math.pow(row.current_value / row.invested_amount, 1 / years) - 1) * 100;
  }
  return { ...row, invested_amount: fromPaise(row.invested_amount), current_value: fromPaise(row.current_value), pnl: fromPaise(pnl), returns_percent: row.invested_amount ? (pnl / row.invested_amount) * 100 : 0, cagr_percent: cagr };
};

app.get('/api/investments', (_req, res) => res.json(all('SELECT * FROM investments ORDER BY id DESC').map(mapInvestment)));

app.post('/api/investments', (req, res) => {
  const missing = required(req.body, ['type', 'name', 'invested_amount', 'current_value']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = run(`INSERT INTO investments (type, name, invested_amount, current_value, purchase_date) VALUES (@type, @name, @invested_amount, @current_value, @purchase_date)`,
      { ...req.body, invested_amount: toPaise(req.body.invested_amount), current_value: toPaise(req.body.current_value), purchase_date: req.body.purchase_date || null });
    res.status(201).json(mapInvestment(get('SELECT * FROM investments WHERE id = ?', [info.lastInsertRowid])));
  } catch (e) { fail(res, e); }
});

app.put('/api/investments/:id', (req, res) => {
  const missing = required(req.body, ['type', 'name', 'invested_amount', 'current_value']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE investments SET type=@type, name=@name, invested_amount=@invested_amount, current_value=@current_value, purchase_date=@purchase_date WHERE id=@id`,
      { ...req.body, id: req.params.id, invested_amount: toPaise(req.body.invested_amount), current_value: toPaise(req.body.current_value), purchase_date: req.body.purchase_date || null });
    res.json(mapInvestment(get('SELECT * FROM investments WHERE id = ?', [req.params.id])));
  } catch (e) { fail(res, e); }
});

app.delete('/api/investments/:id', (req, res) => { run('DELETE FROM investments WHERE id = ?', [req.params.id]); res.status(204).end(); });

// ── BALANCES (LOANS) ─────────────────────────────────────────────────────────
const mapBalance = (b, reps) => {
  const totalRepaid = reps.filter(r => r.balance_id === b.id).reduce((s, r) => s + r.amount, 0);
  let interest = 0;
  if (b.interest_rate > 0) {
    const days = (new Date() - new Date(b.date)) / (1000*60*60*24);
    interest = b.amount * (b.interest_rate / 100) * (Math.max(0, days) / 365.25);
  }
  const remaining = Math.max(0, b.amount + interest - totalRepaid);
  return { ...b, amount: fromPaise(b.amount), interest_accrued: fromPaise(interest), total_repaid: fromPaise(totalRepaid), remaining: fromPaise(remaining),
    overdue: !b.settled && b.due_date < new Date().toISOString().slice(0,10),
    repayments: reps.filter(r => r.balance_id === b.id).map(r => ({ ...r, amount: fromPaise(r.amount) })) };
};

app.get('/api/balances', (_req, res) => {
  const rows = all('SELECT * FROM balances ORDER BY settled ASC, due_date ASC, id DESC');
  const reps = all('SELECT * FROM repayments ORDER BY date DESC');
  res.json(rows.map(r => mapBalance(r, reps)));
});

app.post('/api/balances', (req, res) => {
  const missing = required(req.body, ['type', 'person_name', 'amount', 'date', 'due_date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    const info = run(`INSERT INTO balances (type, person_name, amount, date, due_date, note, settled, interest_rate, account_id) VALUES (@type, @person_name, @amount, @date, @due_date, @note, @settled, @interest_rate, @account_id)`,
      { ...req.body, amount: toPaise(req.body.amount), interest_rate: Number(req.body.interest_rate || 0), note: req.body.note || '', settled: req.body.settled ? 1 : 0, account_id: req.body.account_id || null });
    const reps = all('SELECT * FROM repayments ORDER BY date DESC');
    res.status(201).json(mapBalance(get('SELECT * FROM balances WHERE id = ?', [info.lastInsertRowid]), reps));
  } catch (e) { fail(res, e); }
});

app.post('/api/balances/:id/repay', (req, res) => {
  const missing = required(req.body, ['amount', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run('INSERT INTO repayments (balance_id, amount, date, account_id) VALUES (@id, @amt, @dt, @account_id)', { id: req.params.id, amt: toPaise(req.body.amount), dt: req.body.date, account_id: req.body.account_id || null });
    const reps = all('SELECT * FROM repayments ORDER BY date DESC');
    res.json(mapBalance(get('SELECT * FROM balances WHERE id = ?', [req.params.id]), reps));
  } catch (e) { fail(res, e); }
});

app.put('/api/balances/:id', (req, res) => {
  const missing = required(req.body, ['type', 'person_name', 'amount', 'date', 'due_date']);
  if (missing.length) return res.status(422).json({ error: `Missing: ${missing.join(', ')}` });
  try {
    run(`UPDATE balances SET type=@type, person_name=@person_name, amount=@amount, date=@date, due_date=@due_date, note=@note, settled=@settled, interest_rate=@interest_rate, account_id=@account_id WHERE id=@id`,
      { ...req.body, id: req.params.id, amount: toPaise(req.body.amount), interest_rate: Number(req.body.interest_rate || 0), note: req.body.note || '', settled: req.body.settled ? 1 : 0, account_id: req.body.account_id || null });
    const reps = all('SELECT * FROM repayments ORDER BY date DESC');
    res.json(mapBalance(get('SELECT * FROM balances WHERE id = ?', [req.params.id]), reps));
  } catch (e) { fail(res, e); }
});

app.patch('/api/balances/:id/settle', (req, res) => {
  run('UPDATE balances SET settled = @settled WHERE id = @id', { id: req.params.id, settled: req.body.settled === false ? 0 : 1 });
  const reps = all('SELECT * FROM repayments ORDER BY date DESC');
  res.json(mapBalance(get('SELECT * FROM balances WHERE id = ?', [req.params.id]), reps));
});

app.delete('/api/balances/:id', (req, res) => { run('DELETE FROM balances WHERE id = ?', [req.params.id]); res.status(204).end(); });

// ── CSV EXPORT ───────────────────────────────────────────────────────────────
app.get('/api/export/csv', (req, res) => {
  const { start_date, end_date } = req.query;
  let sql = 'SELECT t.*, a.name as account_name FROM transactions t LEFT JOIN accounts a ON t.account_id = a.id';
  const conds = [];
  const params = {};
  if (start_date) { conds.push('t.date >= @start_date'); params.start_date = start_date; }
  if (end_date) { conds.push('t.date <= @end_date'); params.end_date = end_date; }
  if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
  sql += ' ORDER BY t.date ASC, t.id ASC';
  const rows = all(sql, params).map(mapTxn);
  const header = 'Date,Type,Category,Description,Account,Gross Amount,Deductions,Net Amount,Tags';
  const lines = rows.map(r => `${r.date},${r.type},"${(r.category||'').replace(/"/g,'""')}","${(r.description||'').replace(/"/g,'""')}","${(r.account_name||'').replace(/"/g,'""')}",${r.amount},${r.deductions},${r.amount - r.deductions},"${(r.tags||'').replace(/"/g,'""')}"`);
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="transactions_${start_date || 'all'}_to_${end_date || 'now'}.csv"`);
  res.send([header, ...lines].join('\n'));
});

// ── DASHBOARD ────────────────────────────────────────────────────────────────
app.get('/api/dashboard', (_req, res) => {
  const now = new Date();
  const thisMonth = now.toISOString().slice(0, 7);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7);
  const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1).toISOString().slice(0, 7);

  const totals = get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS total_income, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS total_expense FROM transactions`);

  const monthlyData = (m) => {
    const r = get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense FROM transactions WHERE substr(date,1,7)=@m`, { m });
    return { month: m, income: fromPaise(r.income), expense: fromPaise(r.expense) };
  };

  const past3 = get(`SELECT COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense FROM transactions WHERE substr(date,1,7) >= @m`, { m: threeMonthsAgo });

  const monthly = all(`SELECT substr(date,1,7) AS month, COALESCE(SUM(CASE WHEN type='income' THEN amount - deductions ELSE 0 END),0) AS income, COALESCE(SUM(CASE WHEN type='expense' THEN amount ELSE 0 END),0) AS expense FROM transactions GROUP BY month ORDER BY month DESC LIMIT 6`).reverse();

  const expenseByCategory = all(`SELECT category, COALESCE(SUM(amount),0) AS total FROM transactions WHERE type='expense' GROUP BY category ORDER BY total DESC`);

  const investment = get('SELECT COALESCE(SUM(current_value),0) AS total_value, COALESCE(SUM(invested_amount),0) AS total_invested FROM investments');
  const sip = get('SELECT COALESCE(SUM(amount),0) AS total FROM sips WHERE active = 1');
  const goals = all('SELECT * FROM savings_goals ORDER BY target_date ASC LIMIT 4');
  const totalSaved = get('SELECT COALESCE(SUM(current_amount),0) as total FROM savings_goals').total;

  const bals = all('SELECT * FROM balances');
  const reps = all('SELECT * FROM repayments');
  let pending_lent = 0, pending_borrowed = 0, overdue_count = 0;

  bals.forEach(b => {
    const mb = mapBalance(b, reps);
    if (!b.settled) {
      if (b.type === 'lent') pending_lent += mb.remaining * 100;
      if (b.type === 'borrowed') pending_borrowed += mb.remaining * 100;
      if (mb.overdue) overdue_count++;
    }
  });

  const netBalance = totals.total_income - totals.total_expense - pending_lent + pending_borrowed;
  const balanceAfterInvestment = netBalance - investment.total_invested - totalSaved;

  res.json({
    total_income: fromPaise(totals.total_income),
    total_expense: fromPaise(totals.total_expense),
    net_balance: fromPaise(netBalance),
    balance_after_investment: fromPaise(balanceAfterInvestment),
    investment_value: fromPaise(investment.total_value),
    total_invested: fromPaise(investment.total_invested),
    sip_monthly_total: fromPaise(sip.total),
    this_month: monthlyData(thisMonth),
    last_month: monthlyData(lastMonth),
    past_3_months: { income: fromPaise(past3.income), expense: fromPaise(past3.expense) },
    monthly: monthly.map(m => ({ ...m, income: fromPaise(m.income), expense: fromPaise(m.expense) })),
    expenseByCategory: expenseByCategory.map(e => ({ ...e, total: fromPaise(e.total) })),
    goals: goals.map(mapGoal),
    outstanding_balances: { pending_lent: fromPaise(pending_lent), pending_borrowed: fromPaise(pending_borrowed), overdue_count }
  });
});

app.listen(PORT, () => console.log(`Capital Compass API running on http://localhost:${PORT}`));
