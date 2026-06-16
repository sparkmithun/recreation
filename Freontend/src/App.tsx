import { useCallback, useEffect, useMemo, useState } from "react"
import { format, isSameDay } from "date-fns"
import { CalendarIcon, LogOut, RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ModeToggle } from "@/components/mode-toggle"
import { GameSection } from "@/components/GameSection"
import { BookingDialog } from "@/components/BookingDialog"
import { cn } from "@/lib/utils"
import {
  createBooking,
  clearStoredToken,
  deleteBooking,
  getBookings,
  getConfig,
  login,
  logout,
  me,
  register,
  setStoredToken,
  type AuthUser,
  type Booking,
  type Game,
  type Slot,
} from "@/lib/api"

interface BookingTarget {
  game: Game
  court: number
  slot: Slot
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authChecking, setAuthChecking] = useState(true)
  const [games, setGames] = useState<Game[]>([])
  const [slots, setSlots] = useState<Slot[]>([])
  const [date, setDate] = useState<Date>(new Date())
  const [bookings, setBookings] = useState<Booking[]>([])
  const [target, setTarget] = useState<BookingTarget | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState<Date>(new Date())

  const dateKey = format(date, "yyyy-MM-dd")
  const isToday = isSameDay(date, now)
  const isClosedDay = date.getDay() === 0
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const handleAuthExpired = useCallback(() => {
    clearStoredToken()
    setUser(null)
    setBookings([])
    setError("Session expired. Please login again.")
  }, [])

  // Restore session on app load.
  useEffect(() => {
    me()
      .then((authUser) => setUser(authUser))
      .catch(() => {
        clearStoredToken()
        setUser(null)
      })
      .finally(() => setAuthChecking(false))
  }, [])

  // Live clock (updates every 30s) so "Playing now" / past slots stay accurate.
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])

  // Load static config once.
  useEffect(() => {
    getConfig()
      .then((cfg) => {
        setGames(cfg.games)
        setSlots(cfg.slots)
      })
      .catch((err) => setError(err.message))
  }, [])

  const loadBookings = useCallback(async () => {
    if (!user) {
      setBookings([])
      return
    }
    setLoading(true)
    setError(null)
    try {
      const rows = await getBookings(dateKey)
      setBookings(rows)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load bookings"
      if (message.toLowerCase().includes("unauthorized")) {
        handleAuthExpired()
        return
      }
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [dateKey, handleAuthExpired, user])

  useEffect(() => {
    if (user) loadBookings()
  }, [loadBookings, user])

  const bookingsByGame = useMemo(() => {
    const map: Record<string, Booking[]> = {}
    for (const g of games) map[g.id] = []
    for (const b of bookings) {
      if (!map[b.game_id]) map[b.game_id] = []
      map[b.game_id].push(b)
    }
    return map
  }, [bookings, games])

  const totalSlots = games.reduce((sum, g) => sum + g.courts * slots.length, 0)
  const bookedSlots = bookings.length
  const vacantSlots = totalSlots - bookedSlots

  function scrollToGame(gameId: string) {
    const el = document.getElementById(`game-${gameId}`)
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  async function handleConfirm(player: string) {
    if (!target) return
    try {
      const created = await createBooking({
        game_id: target.game.id,
        court: target.court,
        date: dateKey,
        start_time: target.slot.start,
        player,
      })
      setBookings((prev) => [...prev, created])
      setTarget(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to create booking"
      if (message.toLowerCase().includes("unauthorized")) {
        handleAuthExpired()
      }
      throw err
    }
  }

  async function handleCancel(booking: Booking) {
    const ok = window.confirm(
      `Cancel ${booking.player}'s booking at ${booking.start_time}?`
    )
    if (!ok) return
    try {
      await deleteBooking(booking.id)
      setBookings((prev) => prev.filter((b) => b.id !== booking.id))
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to cancel booking"
      if (message.toLowerCase().includes("unauthorized")) {
        handleAuthExpired()
        return
      }
      setError(message)
    }
  }

  async function handleLogout() {
    try {
      await logout()
    } catch {
      // Even if logout endpoint fails, clear local auth state.
    } finally {
      clearStoredToken()
      setUser(null)
      setBookings([])
      setTarget(null)
      setError(null)
    }
  }

  if (authChecking) {
    return (
      <div className="flex min-h-svh items-center justify-center bg-background text-muted-foreground">
        Loading…
      </div>
    )
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(payload) => {
          setStoredToken(payload.token)
          setUser(payload.user)
          setError(null)
        }}
      />
    )
  }

  return (
    <div className="min-h-svh bg-background">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b bg-background/80 backdrop-blur">
        <div className="container flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-lg font-bold text-primary-foreground">
              S
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight sm:text-xl">
                Siemens Recreation Manager
              </h1>
              <p className="text-xs text-muted-foreground">
                Book courts, boards &amp; tables — see who's playing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden rounded-md border bg-muted/30 px-3 py-1 text-xs text-muted-foreground sm:block">
              Signed in as <span className="font-semibold text-foreground">{user.name}</span>
            </div>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-[220px] justify-start text-left font-normal",
                    !date && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(date, "EEE, dd MMM yyyy")}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <Calendar
                  mode="single"
                  selected={date}
                  onSelect={(d) => d && setDate(d)}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            <Button
              variant="outline"
              size="icon"
              onClick={loadBookings}
              title="Refresh"
            >
              <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
            </Button>

            <ModeToggle />
            <Button variant="outline" size="icon" onClick={handleLogout} title="Logout">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container space-y-6 py-6">
        {/* Summary stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Games" value={games.length} accent="primary" />
          <StatCard label="Total Slots" value={totalSlots} accent="muted" />
          <StatCard label="Booked" value={bookedSlots} accent="destructive" />
          <StatCard label="Vacant" value={vacantSlots} accent="success" />
        </div>

        {/* Sports quick access */}
        <Card>
          <CardContent className="p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Sports quick access
            </div>
            <div className="flex flex-wrap gap-2">
              {games.map((game) => {
                const count = bookingsByGame[game.id]?.length ?? 0
                return (
                  <Button
                    key={game.id}
                    variant="outline"
                    size="sm"
                    onClick={() => scrollToGame(game.id)}
                    className="gap-2"
                  >
                    <span>{game.icon}</span>
                    <span>{game.name}</span>
                    <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                      {count} booked
                    </span>
                  </Button>
                )
              })}
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
            {error}
          </div>
        )}

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <LegendDot className="border-success/50 bg-success/15" label="Vacant" />
          <LegendDot className="border-primary/40 bg-primary/15" label="Booked" />
          <LegendDot className="border-primary bg-primary/15 ring-2 ring-primary" label="Playing now" />
          <LegendDot className="border-border bg-muted/50" label="Closed / Past" />
        </div>

        {/* Game sections */}
        <div className="grid gap-6">
          {games.map((game) => (
            <section key={game.id} id={`game-${game.id}`} className="scroll-mt-24">
              <GameSection
                game={game}
                slots={slots}
                bookings={bookingsByGame[game.id] || []}
                isToday={isToday}
                isClosedDay={isClosedDay}
                nowMinutes={nowMinutes}
                currentUserId={user.id}
                onBook={(court, slot) => setTarget({ game, court, slot })}
                onCancel={handleCancel}
              />
            </section>
          ))}
        </div>
      </main>

      <BookingDialog
        target={target}
        dateLabel={format(date, "EEE, dd MMM yyyy")}
        onClose={() => setTarget(null)}
        onConfirm={handleConfirm}
      />

      <footer className="container py-6 text-center text-xs text-muted-foreground">
        Siemens Recreation Centre · Open Mon–Sat 07:00 – 19:00 · Built with React, Vite &amp;
        SQLite
      </footer>
    </div>
  )
}

function AuthScreen({
  onAuthenticated,
}: {
  onAuthenticated: (payload: { token: string; user: AuthUser }) => void
}) {
  const [mode, setMode] = useState<"login" | "register">("login")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const payload =
        mode === "register"
          ? await register({ name: name.trim(), email: email.trim(), password })
          : await login({ email: email.trim(), password })
      onAuthenticated(payload)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="container flex items-center justify-end py-4">
        <ModeToggle />
      </header>
      <main className="container flex min-h-[calc(100svh-72px)] items-center justify-center py-8">
        <Card className="w-full max-w-md">
          <CardContent className="space-y-5 p-6">
            <div>
              <h1 className="text-2xl font-bold">Siemens Recreation Manager</h1>
              <p className="text-sm text-muted-foreground">
                {mode === "login"
                  ? "Login to continue"
                  : "Create your account to start booking slots"}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant={mode === "login" ? "default" : "outline"}
                onClick={() => setMode("login")}
              >
                Login
              </Button>
              <Button
                type="button"
                variant={mode === "register" ? "default" : "outline"}
                onClick={() => setMode("register")}
              >
                Register
              </Button>
            </div>

            <form className="space-y-4" onSubmit={submit}>
              {mode === "register" && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">Name</Label>
                  <Input
                    id="auth-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your name"
                    maxLength={60}
                    required
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="auth-email">Email</Label>
                <Input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="auth-password">Password</Label>
                <Input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                />
              </div>

              {error && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  {error}
                </div>
              )}

              <Button className="w-full" type="submit" disabled={loading}>
                {loading
                  ? mode === "login"
                    ? "Logging in…"
                    : "Creating account…"
                  : mode === "login"
                    ? "Login"
                    : "Create account"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string
  value: number
  accent: "primary" | "destructive" | "success" | "muted"
}) {
  const accentColor = {
    primary: "text-primary",
    destructive: "text-destructive",
    success: "text-success",
    muted: "text-foreground",
  }[accent]

  return (
    <Card>
      <CardContent className="flex flex-col gap-1 p-4">
        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </span>
        <span className={cn("text-2xl font-bold", accentColor)}>{value}</span>
      </CardContent>
    </Card>
  )
}

function LegendDot({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn("inline-block h-3 w-3 rounded border", className)} />
      {label}
    </span>
  )
}
