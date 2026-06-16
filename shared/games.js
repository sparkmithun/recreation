// Shared game configuration used by both server and client.
// Each game has a number of courts/boards available.
export const GAMES = [
  { id: "table-tennis", name: "Table Tennis", courts: 2, unit: "Court", icon: "🏓" },
  { id: "carrom", name: "Carrom Board", courts: 2, unit: "Board", icon: "🎯" },
  { id: "pool", name: "8 Ball Pool", courts: 3, unit: "Table", icon: "🎱" },
  { id: "foosball", name: "Foosball", courts: 2, unit: "Table", icon: "⚽" },
  { id: "chess", name: "Chess", courts: 2, unit: "Board", icon: "♟️" },
]

// Operating hours -> generate half-hour slots (24h "HH:MM" format).
export const OPEN_HOUR = 7
export const CLOSE_HOUR = 19 // last slot starts at 18:30
export const SLOT_INTERVAL_MINUTES = 30

export function generateSlots() {
  const slots = []
  const openMinutes = OPEN_HOUR * 60
  const closeMinutes = CLOSE_HOUR * 60

  for (
    let startMinutes = openMinutes;
    startMinutes + SLOT_INTERVAL_MINUTES <= closeMinutes;
    startMinutes += SLOT_INTERVAL_MINUTES
  ) {
    const endMinutes = startMinutes + SLOT_INTERVAL_MINUTES

    const startH = Math.floor(startMinutes / 60)
    const startM = startMinutes % 60
    const endH = Math.floor(endMinutes / 60)
    const endM = endMinutes % 60

    const start = `${String(startH).padStart(2, "0")}:${String(startM).padStart(2, "0")}`
    const end = `${String(endH).padStart(2, "0")}:${String(endM).padStart(2, "0")}`
    slots.push({ start, end, label: `${start} - ${end}` })
  }
  return slots
}

export const SLOTS = generateSlots()
