# 🎮 Siemens Recreation Manager

A management web app for the Siemens office recreation centre. Book slots, track
who's playing which game, and see live court/board availability.

Built with **React + Vite**, **shadcn/ui**, **Tailwind CSS**, and **SQLite**
(via `better-sqlite3` + Express).

## Games & capacity

| Game          | Units            |
| ------------- | ---------------- |
| 🏓 Table Tennis | 2 courts        |
| 🎯 Carrom Board | 2 boards        |
| 🎱 8 Ball Pool  | 3 tables        |
| ⚽ Foosball     | 2 tables        |
| ♟️ Chess        | 2 boards        |

Operating hours: **09:00 – 21:00**, in 1-hour slots.

## Features

- 📅 Calendar date picker (shadcn calendar)
- 🟢 **Vacant** / 🔵 **Booked** / 🔴 **Playing now** / ⚪ **Closed** colour-coded slots
- 🌙 Light & dark mode (system aware)
- 💾 Bookings persisted in SQLite — names stored per slot
- ⏱️ Slots auto-show **Vacant** when not booked; past slots show **Closed**
- ❌ Cancel a booking by clicking it

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Start the API + web app together
npm run dev
```

- Web app: http://localhost:5173
- API server: http://localhost:3001 (proxied via `/api`)

The SQLite database is created automatically at `server/data/recreation.db`.

## Scripts

| Command          | Description                          |
| ---------------- | ------------------------------------ |
| `npm run dev`    | Run API + Vite dev server together   |
| `npm run client` | Run only the Vite dev server         |
| `npm run server` | Run only the Express/SQLite API      |
| `npm run build`  | Type-check & build the client        |

## Project structure

```
server/            Express API + SQLite database
  index.js         REST endpoints (bookings CRUD)
  db.js            SQLite schema & connection
shared/games.js    Game list & slot definitions (server-side)
src/
  components/ui/   shadcn/ui primitives
  components/      App components (GameSection, BookingDialog, theme)
  lib/api.ts       Typed API client
  App.tsx          Main dashboard
```
