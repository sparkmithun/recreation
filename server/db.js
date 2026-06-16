import Database from "better-sqlite3"
import { fileURLToPath } from "url"
import path from "path"
import fs from "fs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.join(__dirname, "data")

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const db = new Database(path.join(dataDir, "recreation.db"))
db.pragma("journal_mode = WAL")

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL,
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,
    created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token      TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS bookings (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    game_id    TEXT    NOT NULL,
    court      INTEGER NOT NULL,
    date       TEXT    NOT NULL,         -- YYYY-MM-DD
    start_time TEXT    NOT NULL,         -- HH:MM
    end_time   TEXT    NOT NULL,         -- HH:MM
    user_id    INTEGER,
    player     TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(game_id, court, date, start_time),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
  );
`)

// Lightweight migration for existing databases created before ownership support.
const bookingColumns = db.prepare("PRAGMA table_info(bookings)").all()
const hasUserIdColumn = bookingColumns.some((c) => c.name === "user_id")
if (!hasUserIdColumn) {
  db.exec("ALTER TABLE bookings ADD COLUMN user_id INTEGER")
}

export default db
