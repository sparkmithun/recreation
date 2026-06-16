# 🎮 Siemens Recreation Manager

A management web app for the Siemens office recreation centre. Book slots, track
who's playing which game, and see live court/board availability.

Built with **React + Vite**, **shadcn/ui**, and **Tailwind CSS**.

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

# 2. Start frontend only
npm run dev
```

- Frontend app: http://localhost:5173
- Backend API: run separately (example: http://localhost:3001)

Create a `.env` file in this frontend project root:

```bash
VITE_API_BASE_URL=http://localhost:3001
```

## Scripts

| Command          | Description                          |
| ---------------- | ------------------------------------ |
| `npm run dev`    | Run the Vite frontend dev server     |
| `npm run client` | Run the Vite frontend dev server     |
| `npm run build`  | Type-check & build the client        |

## Project structure

```
src/
  components/ui/   shadcn/ui primitives
  components/      App components (GameSection, BookingDialog, theme)
  lib/api.ts       Typed API client
  App.tsx          Main dashboard
```
