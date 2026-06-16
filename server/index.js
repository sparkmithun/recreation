import express from "express"
import cors from "cors"
import crypto from "crypto"
import { ObjectId } from "mongodb"
import { connectToDatabase, getDb } from "./db.js"
import { GAMES, SLOTS } from "../shared/games.js"

const app = express()
app.use(cors())
app.use(express.json())

const PORT = Number(process.env.PORT || 3001)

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

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString("hex")
  await getDb().collection("sessions").insertOne({
    token,
    user_id: String(userId),
    created_at: new Date().toISOString(),
  })
  return token
}

function getBearerToken(req) {
  const auth = req.headers.authorization || ""
  if (!auth.startsWith("Bearer ")) return null
  return auth.slice(7).trim()
}

async function requireAuth(req, res, next) {
  const token = getBearerToken(req)
  if (!token) {
    return res.status(401).json({ error: "Unauthorized" })
  }

  const session = await getDb().collection("sessions").findOne({ token })
  if (!session?.user_id) {
    return res.status(401).json({ error: "Unauthorized" })
  }

  let userId
  try {
    userId = new ObjectId(session.user_id)
  } catch {
    return res.status(401).json({ error: "Unauthorized" })
  }

  const user = await getDb().collection("users").findOne({ _id: userId })

  if (!user) {
    return res.status(401).json({ error: "Unauthorized" })
  }

  req.user = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
  }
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

app.post("/api/auth/register", async (req, res) => {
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

  const exists = await getDb().collection("users").findOne({ email: normalizedEmail })
  if (exists) {
    return res.status(409).json({ error: "Email is already registered" })
  }

  const info = await getDb().collection("users").insertOne({
    name: displayName,
    email: normalizedEmail,
    password_hash: hashPassword(rawPassword),
    created_at: new Date().toISOString(),
  })

  const user = {
    id: info.insertedId.toString(),
    name: displayName,
    email: normalizedEmail,
  }
  const token = await createSession(user.id)
  res.status(201).json({ token, user })
})

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {}
  const normalizedEmail = String(email || "").trim().toLowerCase()
  const rawPassword = String(password || "")

  const userRow = await getDb().collection("users").findOne({ email: normalizedEmail })

  if (!userRow || !verifyPassword(rawPassword, userRow.password_hash)) {
    return res.status(401).json({ error: "Invalid email or password" })
  }

  const token = await createSession(userRow._id.toString())
  res.json({
    token,
    user: { id: userRow._id.toString(), name: userRow.name, email: userRow.email },
  })
})

app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: req.user })
})

app.post("/api/auth/logout", requireAuth, async (req, res) => {
  await getDb().collection("sessions").deleteOne({ token: req.sessionToken })
  res.json({ ok: true })
})

// Get all bookings for a specific date.
app.get("/api/bookings", requireAuth, async (req, res) => {
  const { date } = req.query
  if (!date) {
    return res.status(400).json({ error: "Missing 'date' query parameter" })
  }

  const bookings = await getDb()
    .collection("bookings")
    .find({ date: String(date) })
    .sort({ start_time: 1 })
    .toArray()

  const userIds = Array.from(new Set(bookings.map((b) => b.user_id).filter(Boolean)))
  const users = userIds.length
    ? await getDb()
        .collection("users")
        .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } })
        .toArray()
    : []

  const userMap = new Map(users.map((u) => [u._id.toString(), u.name]))

  const rows = bookings.map((b) => ({
    id: b._id.toString(),
    game_id: b.game_id,
    court: b.court,
    date: b.date,
    start_time: b.start_time,
    end_time: b.end_time,
    player: b.player,
    user_id: b.user_id ?? null,
    owner_name: b.user_id ? userMap.get(b.user_id) || null : null,
  }))

  res.json(rows)
})

// Create a booking for a slot.
app.post("/api/bookings", requireAuth, async (req, res) => {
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
    const info = await getDb().collection("bookings").insertOne({
      game_id,
      court: courtNum,
      date,
      start_time: slot.start,
      end_time: slot.end,
      user_id: req.user.id,
      player: name,
      created_at: new Date().toISOString(),
    })

    const row = {
      id: info.insertedId.toString(),
      game_id,
      court: courtNum,
      date,
      start_time: slot.start,
      end_time: slot.end,
      player: name,
      user_id: req.user.id,
      owner_name: req.user.name,
    }
    res.status(201).json(row)
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ error: "That slot is already booked" })
    }
    res.status(500).json({ error: "Failed to create booking" })
  }
})

// Cancel / free a booking.
app.delete("/api/bookings/:id", requireAuth, async (req, res) => {
  const id = String(req.params.id)
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: "Invalid booking id" })
  }

  const booking = await getDb().collection("bookings").findOne({ _id: new ObjectId(id) })

  if (!booking) {
    return res.status(404).json({ error: "Booking not found" })
  }

  if (booking.user_id == null || String(booking.user_id) !== String(req.user.id)) {
    return res
      .status(403)
      .json({ error: "Only the user who booked this slot can cancel it" })
  }

  const info = await getDb().collection("bookings").deleteOne({ _id: new ObjectId(id) })
  if (info.deletedCount === 0) return res.status(404).json({ error: "Booking not found" })
  res.json({ ok: true })
})

async function startServer() {
  await connectToDatabase()
  app.listen(PORT, () => {
    console.log(`🎮 Recreation API running at http://localhost:${PORT}`)
  })
}

startServer().catch((err) => {
  console.error("Failed to start server", err)
  process.exit(1)
})
