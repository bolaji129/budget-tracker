const BASE = process.env.REACT_APP_API_URL || "http://localhost:3001";

async function req(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export const api = {
  getTransactions: (month) => req("GET", `/api/transactions${month ? `?month=${month}` : ""}`),
  addTransaction: (tx) => req("POST", "/api/transactions", tx),
  updateTransaction: (id, tx) => req("PUT", `/api/transactions/${id}`, tx),
  deleteTransaction: (id) => req("DELETE", `/api/transactions/${id}`),

  getBudgets: (monthKey) => req("GET", `/api/budgets/${monthKey}`),
  saveBudgets: (monthKey, budgets) => req("POST", `/api/budgets/${monthKey}`, budgets),

  getIncome: (monthKey) => req("GET", `/api/income/${monthKey}`),
  saveIncome: (monthKey, amount) => req("POST", `/api/income/${monthKey}`, { amount }),

  getAnalytics: () => req("GET", "/api/analytics"),
};
