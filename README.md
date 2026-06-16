# 🎮 Siemens Recreation Manager

A management web app for the Siemens office recreation centre. Book slots, track
who's playing which game, and see live court/board availability.

Built with **React + Vite**, **shadcn/ui**, **Tailwind CSS**, and **MongoDB**
(via Express + MongoDB Node driver).

## Games & capacity

| Game          | Units            |
| ------------- | ---------------- |
| 🏓 Table Tennis | 2 courts        |
| 🎯 Carrom Board | 2 boards        |
| 🎱 8 Ball Pool  | 3 tables        |
| ⚽ Foosball     | 2 tables        |
| ♟️ Chess        | 2 boards        |

Operating hours: **07:00 – 19:00**, in 30-minute slots, Monday to Saturday.

## Features

- 📅 Calendar date picker (shadcn calendar)
- 🟢 **Vacant** / 🔵 **Booked** / 🔴 **Playing now** / ⚪ **Closed** colour-coded slots
- 🌙 Light & dark mode (system aware)
- 💾 Bookings persisted in MongoDB — names stored per slot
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

Create a `.env` file in the project root (already included as a template):

```bash
MONGO_URI=mongodb://127.0.0.1:27017
MONGO_DB_NAME=siemens_recreation_manager
PORT=3001
```

## Scripts

| Command          | Description                          |
| ---------------- | ------------------------------------ |
| `npm run dev`    | Run API + Vite dev server together   |
| `npm run client` | Run only the Vite dev server         |
| `npm run server` | Run only the Express/MongoDB API     |
| `npm run build`  | Type-check & build the client        |

## Project structure

```
server/            Express API + MongoDB database
  index.js         REST endpoints (bookings CRUD)
  db.js            Mongo connection & indexes
shared/games.js    Game list & slot definitions (server-side)
src/
  components/ui/   shadcn/ui primitives
  components/      App components (GameSection, BookingDialog, theme)
  lib/api.ts       Typed API client
  App.tsx          Main dashboard
```
