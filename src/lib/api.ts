export interface Game {
  id: string
  name: string
  courts: number
  unit: string
  icon: string
}

export interface Slot {
  start: string
  end: string
  label: string
}

export interface Booking {
  id: string
  game_id: string
  court: number
  date: string
  start_time: string
  end_time: string
  player: string
  user_id: string | null
  owner_name?: string | null
}

export interface AuthUser {
  id: string
  name: string
  email: string
}

const TOKEN_KEY = "srm-auth-token"

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY)
}

async function handle(res: Response) {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.error || `Request failed (${res.status})`)
  }
  return res.json()
}

export async function getConfig(): Promise<{ games: Game[]; slots: Slot[] }> {
  return handle(await fetch("/api/config"))
}

function authHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  const token = getStoredToken()
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }
  return headers
}

export async function getBookings(date: string): Promise<Booking[]> {
  return handle(
    await fetch(`/api/bookings?date=${encodeURIComponent(date)}`, {
      headers: authHeaders(),
    })
  )
}

export async function createBooking(payload: {
  game_id: string
  court: number
  date: string
  start_time: string
  player: string
}): Promise<Booking> {
  return handle(
    await fetch("/api/bookings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders(),
      },
      body: JSON.stringify(payload),
    })
  )
}

export async function deleteBooking(id: string): Promise<void> {
  await handle(
    await fetch(`/api/bookings/${id}`, {
      method: "DELETE",
      headers: authHeaders(),
    })
  )
}

export async function register(payload: {
  name: string
  email: string
  password: string
}): Promise<{ token: string; user: AuthUser }> {
  return handle(
    await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  )
}

export async function login(payload: {
  email: string
  password: string
}): Promise<{ token: string; user: AuthUser }> {
  return handle(
    await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
  )
}

export async function me(): Promise<AuthUser> {
  const data = await handle(
    await fetch("/api/auth/me", {
      headers: authHeaders(),
    })
  )
  return data.user as AuthUser
}

export async function logout(): Promise<void> {
  await handle(
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: authHeaders(),
    })
  )
}
