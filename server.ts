import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("wallet.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    service TEXT NOT NULL,
    type TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount REAL NOT NULL,
    recipient TEXT NOT NULL,
    category TEXT NOT NULL,
    remark TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/transactions", (req, res) => {
    const transactions = db.prepare("SELECT * FROM transactions ORDER BY timestamp DESC").all();
    res.json(transactions);
  });

  app.post("/api/transactions", (req, res) => {
    const { service, type, currency, amount, recipient, category, remark } = req.body;
    const stmt = db.prepare(`
      INSERT INTO transactions (service, type, currency, amount, recipient, category, remark)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const result = stmt.run(service, type, currency, amount, recipient, category, remark);
    res.json({ id: result.lastInsertRowid });
  });

  app.get("/api/summary", (req, res) => {
    const daily = db.prepare(`
      SELECT currency, SUM(amount) as total 
      FROM transactions 
      WHERE timestamp >= date('now', 'start of day')
      GROUP BY currency
    `).all();

    const weekly = db.prepare(`
      SELECT currency, SUM(amount) as total 
      FROM transactions 
      WHERE timestamp >= date('now', '-7 days')
      GROUP BY currency
    `).all();

    const monthly = db.prepare(`
      SELECT currency, SUM(amount) as total 
      FROM transactions 
      WHERE timestamp >= date('now', 'start of month')
      GROUP BY currency
    `).all();

    res.json({ daily, weekly, monthly });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
