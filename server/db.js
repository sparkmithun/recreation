import "dotenv/config"
import { MongoClient } from "mongodb"

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017"
const MONGO_DB_NAME = process.env.MONGO_DB_NAME || "siemens_recreation_manager"

let client = null
let db = null

export async function connectToDatabase() {
  if (db) return db

  client = new MongoClient(MONGO_URI)
  await client.connect()
  db = client.db(MONGO_DB_NAME)

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ token: 1 }, { unique: true }),
    db
      .collection("bookings")
      .createIndex({ game_id: 1, court: 1, date: 1, start_time: 1 }, { unique: true }),
  ])

  return db
}

export function getDb() {
  if (!db) {
    throw new Error("Database not initialized. Call connectToDatabase() first.")
  }
  return db
}
