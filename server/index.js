import express from "express"
import cors from "cors"
import crypto from "crypto"
import db from "./db.js"
import { GAMES, SLOTS } from "../shared/games.js"

const app = express()
app.use(cors())
app.use(express.json())

const PORT = 3001

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex")
  const hash = crypto.scryptSync(password, salt, 64).toString("hex")
  return `${salt}:${hash}`
}

function verifyPassword(password, storedHash) {
  const [salt, hash] = String(storedHash).split(":")
  if (!salt || !hash) return false
  const candidate = crypto.scryptSync(password, salt, 64).toString("hex")
  return crypto.timingSafeEqual(Buffer.from(candidate), Buffer.from(hash))
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex")
  db.prepare("INSERT INTO sessions (token, user_id) VALUES (?, ?)").run(token, userId)
  return token
}

function getBearerToken(req) {
  const auth = req.headers.authorization || ""
  if (!auth.startsWith("Bearer ")) return null
  return auth.slice(7).trim()
}

function requireAuth(req, res, next) {
  const token = getBearerToken(req)
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" })
  }

  const row = db
    .prepare(
      `SELECT users.id, users.name, users.email
       FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token = ?`
    )
    .get(token)

  if (!row) {
    return res.status(401).json({ error: "Unauthorized" })
  }

  req.user = row
  req.sessionToken = token
  next()
}

function isMondayToSaturday(dateString) {
  // Parse as local date to avoid timezone shifts.
  const [y, m, d] = String(dateString).split("-").map(Number)
  if (!y || !m || !d) return false
  const day = new Date(y, m - 1, d).getDay()
  return day >= 1 && day <= 6
}

// Expose static configuration (games + slots) to the client.
app.get("/api/config", (_req, res) => {
  res.json({ games: GAMES, slots: SLOTS })
})

app.post("/api/auth/register", (req, res) => {
  const { name, email, password } = req.body || {}
  const displayName = String(name || "").trim()
  const normalizedEmail = String(email || "").trim().toLowerCase()
  const rawPassword = String(password || "")

  if (!displayName || displayName.length > 60) {
    return res.status(400).json({ error: "Name is required (max 60 chars)" })
  }
  if (!normalizedEmail || !normalizedEmail.includes("@")) {
    return res.status(400).json({ error: "Valid email is required" })
  }
  if (rawPassword.length < 6) {
    return res.status(400).json({ error: "Password must be at least 6 characters" })
  }

  const exists = db
    .prepare("SELECT id FROM users WHERE email = ?")
    .get(normalizedEmail)
  if (exists) {
    return res.status(409).json({ error: "Email is already registered" })
  }

  const info = db
    .prepare("INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)")
    .run(displayName, normalizedEmail, hashPassword(rawPassword))

  const user = {
    id: Number(info.lastInsertRowid),
    name: displayName,
    email: normalizedEmail,
  }
  const token = createSession(user.id)
  res.status(201).json({ token, user })
})

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {}
  const normalizedEmail = String(email || "").trim().toLowerCase()
  const rawPassword = String(password || "")

  const userRow = db
    .prepare("SELECT id, name, email, password_hash FROM users WHERE email = ?")
    .get(normalizedEmail)

  if (!userRow || !verifyPassword(rawPassword, userRow.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password" })
  }

  const token = createSession(userRow.id)
  res.json({
    token,
    user: { id: userRow.id, name: userRow.name, email: userRow.email },
  })
})

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user })
})

app.post("/api/auth/logout", requireAuth, (req, res) => {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(req.sessionToken)
  res.json({ ok: true })
})

// Get all bookings for a specific date.
app.get("/api/bookings", requireAuth, (req, res) => {
  const { date } = req.query
  if (!date) {
    return res.status(400).json({ error: "Missing 'date' query parameter" })
  }
  const rows = db
    .prepare(
      `SELECT
         bookings.id,
         bookings.game_id,
         bookings.court,
         bookings.date,
         bookings.start_time,
         bookings.end_time,
         bookings.player,
         bookings.user_id,
         users.name AS owner_name
       FROM bookings
       LEFT JOIN users ON users.id = bookings.user_id
       WHERE bookings.date = ?
       ORDER BY bookings.start_time`
    )
    .all(date)
  res.json(rows)
})

// Create a booking for a slot.
app.post("/api/bookings", requireAuth, (req, res) => {
  const { game_id, court, date, start_time, player } = req.body || {}

  // Basic validation.
  if (!game_id || court == null || !date || !start_time || !player) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  const game = GAMES.find((g) => g.id === game_id)
  if (!game) return res.status(400).json({ error: "Unknown game" })

  if (!isMondayToSaturday(date)) {
    return res
      .status(400)
      .json({ error: "Bookings are allowed only from Monday to Saturday" })
  }

  const courtNum = Number(court)
  if (!Number.isInteger(courtNum) || courtNum < 1 || courtNum > game.courts) {
    return res.status(400).json({ error: "Invalid court number" })
  }

  const slot = SLOTS.find((s) => s.start === start_time)
  if (!slot) return res.status(400).json({ error: "Invalid time slot" })

  const name = String(player).trim()
  if (name.length === 0 || name.length > 60) {
    return res.status(400).json({ error: "Player name is required (max 60 chars)" })
  }

  try {
    const info = db
      .prepare(
        `INSERT INTO bookings (game_id, court, date, start_time, end_time, user_id, player)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(game_id, courtNum, date, slot.start, slot.end, req.user.id, name)

    const row = db
      .prepare(
        `SELECT
           bookings.id,
           bookings.game_id,
           bookings.court,
           bookings.date,
           bookings.start_time,
           bookings.end_time,
           bookings.player,
           bookings.user_id,
           users.name AS owner_name
         FROM bookings
         LEFT JOIN users ON users.id = bookings.user_id
         WHERE bookings.id = ?`
      )
      .get(info.lastInsertRowid)
    res.status(201).json(row)
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return res.status(409).json({ error: "That slot is already booked" })
    }
    res.status(500).json({ error: "Failed to create booking" })
  }
})

// Cancel / free a booking.
app.delete("/api/bookings/:id", requireAuth, (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) {
    return res.status(400).json({ error: "Invalid booking id" })
  }

  const booking = db
    .prepare("SELECT id, user_id FROM bookings WHERE id = ?")
    .get(id)

  if (!booking) {
    return res.status(404).json({ error: "Booking not found" })
  }

  if (booking.user_id == null || Number(booking.user_id) !== Number(req.user.id)) {
    return res
      .status(403)
      .json({ error: "Only the user who booked this slot can cancel it" })
  }

  const info = db.prepare("DELETE FROM bookings WHERE id = ?").run(id)
  if (info.changes === 0) return res.status(404).json({ error: "Booking not found" })
  res.json({ ok: true })
})

app.listen(PORT, () => {
  console.log(`🎮 Recreation API running at http://localhost:${PORT}`)
})
