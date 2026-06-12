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

const money = (value) => Number(value || 0);
const required = (body, fields) => fields.filter((field) => body[field] === undefined || body[field] === '');

function fail(res, error) {
  const message = error?.message || 'Something went wrong';
  res.status(400).json({ error: message });
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/transactions', (req, res) => {
  const { type } = req.query;
  const rows = type && ['income', 'expense'].includes(type)
    ? all('SELECT * FROM transactions WHERE type = @type ORDER BY date DESC, id DESC', { type })
    : all('SELECT * FROM transactions ORDER BY date DESC, id DESC');
  res.json(rows);
});

app.post('/api/transactions', (req, res) => {
  const missing = required(req.body, ['type', 'amount', 'category', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO transactions (type, amount, category, description, date)
       VALUES (@type, @amount, @category, @description, @date)`,
      { ...req.body, amount: money(req.body.amount), description: req.body.description || '' },
    );
    res.status(201).json(get('SELECT * FROM transactions WHERE id = ?', [info.lastInsertRowid]));
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/transactions/:id', (req, res) => {
  const missing = required(req.body, ['type', 'amount', 'category', 'date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    run(
      `UPDATE transactions
       SET type = @type, amount = @amount, category = @category, description = @description, date = @date
       WHERE id = @id`,
      { ...req.body, id: req.params.id, amount: money(req.body.amount), description: req.body.description || '' },
    );
    res.json(get('SELECT * FROM transactions WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.delete('/api/transactions/:id', (req, res) => {
  run('DELETE FROM transactions WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.get('/api/budgets', (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  const budgets = all('SELECT * FROM budgets WHERE month = @month ORDER BY category', { month });
  const spending = all(
    `SELECT category, COALESCE(SUM(amount), 0) AS spent
     FROM transactions
     WHERE type = 'expense' AND substr(date, 1, 7) = @month
     GROUP BY category`,
    { month },
  );
  const spentByCategory = Object.fromEntries(spending.map((row) => [row.category, money(row.spent)]));
  res.json(budgets.map((budget) => ({
    ...budget,
    spent: spentByCategory[budget.category] || 0,
    remaining: money(budget.limit_amount) - (spentByCategory[budget.category] || 0),
    percent: budget.limit_amount ? Math.round(((spentByCategory[budget.category] || 0) / budget.limit_amount) * 100) : 0,
  })));
});

app.post('/api/budgets', (req, res) => {
  const missing = required(req.body, ['month', 'category', 'limit_amount']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO budgets (month, category, limit_amount)
       VALUES (@month, @category, @limit_amount)
       ON CONFLICT(month, category) DO UPDATE SET limit_amount = excluded.limit_amount`,
      { ...req.body, limit_amount: money(req.body.limit_amount) },
    );
    const row = get('SELECT * FROM budgets WHERE month = @month AND category = @category', req.body);
    res.status(info.lastInsertRowid ? 201 : 200).json(row);
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/budgets/:id', (req, res) => {
  const missing = required(req.body, ['month', 'category', 'limit_amount']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    run(
      `UPDATE budgets SET month = @month, category = @category, limit_amount = @limit_amount WHERE id = @id`,
      { ...req.body, id: req.params.id, limit_amount: money(req.body.limit_amount) },
    );
    res.json(get('SELECT * FROM budgets WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.delete('/api/budgets/:id', (req, res) => {
  run('DELETE FROM budgets WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.get('/api/goals', (_req, res) => {
  res.json(all('SELECT * FROM savings_goals ORDER BY target_date ASC, id DESC'));
});

app.post('/api/goals', (req, res) => {
  const missing = required(req.body, ['name', 'target_amount', 'current_amount', 'target_date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO savings_goals (name, target_amount, current_amount, target_date)
       VALUES (@name, @target_amount, @current_amount, @target_date)`,
      {
        ...req.body,
        target_amount: money(req.body.target_amount),
        current_amount: money(req.body.current_amount),
      },
    );
    res.status(201).json(get('SELECT * FROM savings_goals WHERE id = ?', [info.lastInsertRowid]));
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/goals/:id', (req, res) => {
  const missing = required(req.body, ['name', 'target_amount', 'current_amount', 'target_date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    run(
      `UPDATE savings_goals
       SET name = @name, target_amount = @target_amount, current_amount = @current_amount, target_date = @target_date
       WHERE id = @id`,
      {
        ...req.body,
        id: req.params.id,
        target_amount: money(req.body.target_amount),
        current_amount: money(req.body.current_amount),
      },
    );
    res.json(get('SELECT * FROM savings_goals WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.post('/api/goals/:id/add-saving', (req, res) => {
  try {
    run('UPDATE savings_goals SET current_amount = current_amount + @amount WHERE id = @id', {
      id: req.params.id,
      amount: money(req.body.amount),
    });
    res.json(get('SELECT * FROM savings_goals WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.delete('/api/goals/:id', (req, res) => {
  run('DELETE FROM savings_goals WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.get('/api/investments', (_req, res) => {
  const rows = all('SELECT * FROM investments ORDER BY id DESC');
  res.json(rows.map((row) => ({
    ...row,
    pnl: money(row.current_value) - money(row.invested_amount),
    returns_percent: row.invested_amount ? ((row.current_value - row.invested_amount) / row.invested_amount) * 100 : 0,
  })));
});

app.post('/api/investments', (req, res) => {
  const missing = required(req.body, ['type', 'name', 'invested_amount', 'current_value']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO investments (type, name, invested_amount, current_value, purchase_date)
       VALUES (@type, @name, @invested_amount, @current_value, @purchase_date)`,
      {
        ...req.body,
        invested_amount: money(req.body.invested_amount),
        current_value: money(req.body.current_value),
        purchase_date: req.body.purchase_date || null,
      },
    );
    res.status(201).json(get('SELECT * FROM investments WHERE id = ?', [info.lastInsertRowid]));
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/investments/:id', (req, res) => {
  const missing = required(req.body, ['type', 'name', 'invested_amount', 'current_value']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    run(
      `UPDATE investments
       SET type = @type, name = @name, invested_amount = @invested_amount,
           current_value = @current_value, purchase_date = @purchase_date
       WHERE id = @id`,
      {
        ...req.body,
        id: req.params.id,
        invested_amount: money(req.body.invested_amount),
        current_value: money(req.body.current_value),
        purchase_date: req.body.purchase_date || null,
      },
    );
    res.json(get('SELECT * FROM investments WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.delete('/api/investments/:id', (req, res) => {
  run('DELETE FROM investments WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.get('/api/balances', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const rows = all('SELECT * FROM balances ORDER BY settled ASC, due_date ASC, id DESC');
  res.json(rows.map((row) => ({ ...row, overdue: !row.settled && row.due_date < today })));
});

app.post('/api/balances', (req, res) => {
  const missing = required(req.body, ['type', 'person_name', 'amount', 'date', 'due_date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    const info = run(
      `INSERT INTO balances (type, person_name, amount, date, due_date, note, settled)
       VALUES (@type, @person_name, @amount, @date, @due_date, @note, @settled)`,
      {
        ...req.body,
        amount: money(req.body.amount),
        note: req.body.note || '',
        settled: req.body.settled ? 1 : 0,
      },
    );
    res.status(201).json(get('SELECT * FROM balances WHERE id = ?', [info.lastInsertRowid]));
  } catch (error) {
    fail(res, error);
  }
});

app.put('/api/balances/:id', (req, res) => {
  const missing = required(req.body, ['type', 'person_name', 'amount', 'date', 'due_date']);
  if (missing.length) return res.status(422).json({ error: `Missing fields: ${missing.join(', ')}` });
  try {
    run(
      `UPDATE balances
       SET type = @type, person_name = @person_name, amount = @amount, date = @date,
           due_date = @due_date, note = @note, settled = @settled
       WHERE id = @id`,
      {
        ...req.body,
        id: req.params.id,
        amount: money(req.body.amount),
        note: req.body.note || '',
        settled: req.body.settled ? 1 : 0,
      },
    );
    res.json(get('SELECT * FROM balances WHERE id = ?', [req.params.id]));
  } catch (error) {
    fail(res, error);
  }
});

app.patch('/api/balances/:id/settle', (req, res) => {
  run('UPDATE balances SET settled = @settled WHERE id = @id', {
    id: req.params.id,
    settled: req.body.settled === false ? 0 : 1,
  });
  res.json(get('SELECT * FROM balances WHERE id = ?', [req.params.id]));
});

app.delete('/api/balances/:id', (req, res) => {
  run('DELETE FROM balances WHERE id = ?', [req.params.id]);
  res.status(204).end();
});

app.get('/api/dashboard', (_req, res) => {
  const totals = get(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense
    FROM transactions
  `);
  const monthly = all(`
    SELECT substr(date, 1, 7) AS month,
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
    FROM transactions
    GROUP BY month
    ORDER BY month DESC
    LIMIT 6
  `).reverse();
  const expenseByCategory = all(`
    SELECT category, COALESCE(SUM(amount), 0) AS total
    FROM transactions
    WHERE type = 'expense'
    GROUP BY category
    ORDER BY total DESC
  `);
  const investment = get('SELECT COALESCE(SUM(current_value), 0) AS total FROM investments');
  const goals = all('SELECT * FROM savings_goals ORDER BY target_date ASC LIMIT 4');
  const outstandingBalances = get(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'lent' AND settled = 0 THEN amount ELSE 0 END), 0) AS pending_lent,
      COALESCE(SUM(CASE WHEN type = 'borrowed' AND settled = 0 THEN amount ELSE 0 END), 0) AS pending_borrowed,
      COALESCE(SUM(CASE WHEN settled = 0 AND due_date < date('now') THEN 1 ELSE 0 END), 0) AS overdue_count
    FROM balances
  `);
  res.json({
    total_income: money(totals.total_income),
    total_expense: money(totals.total_expense),
    net_balance: money(totals.total_income) - money(totals.total_expense),
    investment_value: money(investment.total),
    monthly,
    expenseByCategory,
    goals,
    outstanding_balances: outstandingBalances,
  });
});

app.listen(PORT, () => {
  console.log(`Capital Compass API running on http://localhost:${PORT}`);
});
