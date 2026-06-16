require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3001;

// ── DB ────────────────────────────────────────────────────────────────────────
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.CLIENT_URL || "*" }));
app.use(express.json());

// ── Init DB ───────────────────────────────────────────────────────────────────
async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS transactions (
      id SERIAL PRIMARY KEY,
      amount NUMERIC(12,2) NOT NULL,
      type VARCHAR(10) NOT NULL DEFAULT 'expense',
      category VARCHAR(50) NOT NULL,
      note TEXT,
      date DATE NOT NULL,
      month_key CHAR(7) NOT NULL,
      created_at TIMESTAMP DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id SERIAL PRIMARY KEY,
      month_key CHAR(7) NOT NULL,
      category VARCHAR(50) NOT NULL,
      amount NUMERIC(12,2) NOT NULL,
      UNIQUE(month_key, category)
    );

    CREATE TABLE IF NOT EXISTS income (
      id SERIAL PRIMARY KEY,
      month_key CHAR(7) NOT NULL UNIQUE,
      amount NUMERIC(12,2) NOT NULL
    );
  `);
  console.log("DB ready");
}

// ── Routes ────────────────────────────────────────────────────────────────────

// Health
app.get("/", (req, res) => res.json({ status: "ok" }));

// --- Transactions ---
app.get("/api/transactions", async (req, res) => {
  try {
    const { month } = req.query;
    const q = month
      ? "SELECT * FROM transactions WHERE month_key = $1 ORDER BY date DESC, id DESC"
      : "SELECT * FROM transactions ORDER BY date DESC, id DESC";
    const { rows } = await pool.query(q, month ? [month] : []);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/transactions", async (req, res) => {
  try {
    const { amount, type, category, note, date } = req.body;
    const month_key = date.slice(0, 7);
    const { rows } = await pool.query(
      "INSERT INTO transactions (amount, type, category, note, date, month_key) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *",
      [amount, type || "expense", category, note || "", date, month_key]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/transactions/:id", async (req, res) => {
  try {
    const { amount, type, category, note, date } = req.body;
    const month_key = date.slice(0, 7);
    const { rows } = await pool.query(
      "UPDATE transactions SET amount=$1, type=$2, category=$3, note=$4, date=$5, month_key=$6 WHERE id=$7 RETURNING *",
      [amount, type, category, note || "", date, month_key, req.params.id]
    );
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/transactions/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM transactions WHERE id=$1", [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Budgets ---
app.get("/api/budgets/:monthKey", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT category, amount FROM budgets WHERE month_key=$1",
      [req.params.monthKey]
    );
    const result = {};
    rows.forEach(r => { result[r.category] = parseFloat(r.amount); });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/budgets/:monthKey", async (req, res) => {
  try {
    const { monthKey } = req.params;
    const budgets = req.body; // { category: amount }
    for (const [category, amount] of Object.entries(budgets)) {
      if (amount > 0) {
        await pool.query(
          "INSERT INTO budgets (month_key, category, amount) VALUES ($1,$2,$3) ON CONFLICT (month_key, category) DO UPDATE SET amount=$3",
          [monthKey, category, amount]
        );
      } else {
        await pool.query("DELETE FROM budgets WHERE month_key=$1 AND category=$2", [monthKey, category]);
      }
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Income ---
app.get("/api/income/:monthKey", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT amount FROM income WHERE month_key=$1",
      [req.params.monthKey]
    );
    res.json({ amount: rows[0] ? parseFloat(rows[0].amount) : 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/income/:monthKey", async (req, res) => {
  try {
    const { amount } = req.body;
    await pool.query(
      "INSERT INTO income (month_key, amount) VALUES ($1,$2) ON CONFLICT (month_key) DO UPDATE SET amount=$2",
      [req.params.monthKey, amount]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Analytics (last 6 months summary) ---
app.get("/api/analytics", async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT month_key,
             SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) AS spent,
             SUM(CASE WHEN type='income' THEN amount ELSE 0 END) AS earned
      FROM transactions
      GROUP BY month_key
      ORDER BY month_key DESC
      LIMIT 6
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Start ─────────────────────────────────────────────────────────────────────
initDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
});
