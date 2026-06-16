import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { Booking, Game, Slot } from "@/lib/api"

interface GameSectionProps {
  game: Game
  slots: Slot[]
  bookings: Booking[]
  isToday: boolean
  isClosedDay: boolean
  nowMinutes: number
  currentUserId: string
  onBook: (court: number, slot: Slot) => void
  onCancel: (booking: Booking) => void
}

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number)
  return h * 60 + m
}

export function GameSection({
  game,
  slots,
  bookings,
  isToday,
  isClosedDay,
  nowMinutes,
  currentUserId,
  onBook,
  onCancel,
}: GameSectionProps) {
  const courts = Array.from({ length: game.courts }, (_, i) => i + 1)

  const bookedCount = bookings.length
  const totalSlots = game.courts * slots.length

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 border-b bg-muted/40">
        <CardTitle className="flex items-center gap-3 text-lg">
          <span className="text-2xl">{game.icon}</span>
          {game.name}
          <span className="text-sm font-normal text-muted-foreground">
            {game.courts} {game.unit.toLowerCase()}s
          </span>
        </CardTitle>
        <Badge variant={bookedCount > 0 ? "default" : "secondary"}>
          {bookedCount}/{totalSlots} booked
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4 p-4">
        {courts.map((court) => (
          <div key={court}>
            <div className="mb-2 text-sm font-semibold text-muted-foreground">
              {game.unit} {court}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {slots.map((slot) => {
                const booking = bookings.find(
                  (b) => b.court === court && b.start_time === slot.start
                )
                const isPast =
                  isToday && toMinutes(slot.end) <= nowMinutes
                const isClosed = isClosedDay || isPast
                const isOwner = booking?.user_id === currentUserId
                const isActive =
                  isToday &&
                  toMinutes(slot.start) <= nowMinutes &&
                  toMinutes(slot.end) > nowMinutes

                if (booking) {
                  return (
                    <button
                      key={slot.start}
                      onClick={() => !isClosed && isOwner && onCancel(booking)}
                      disabled={isClosed || !isOwner}
                      title={
                        isClosedDay
                          ? "Closed on Sundays"
                          : isPast
                            ? "Past slot"
                            : isOwner
                              ? "Click to cancel booking"
                              : "Only booking owner can cancel"
                      }
                      className={cn(
                        "group flex flex-col items-start rounded-lg border p-2 text-left transition-colors",
                        isClosed
                          ? "border-border bg-muted/50 opacity-60"
                          : "border-primary/40 bg-primary/10 hover:border-destructive hover:bg-destructive/10",
                        isActive && !isClosed && "ring-2 ring-primary"
                      )}
                    >
                      <span className="text-xs font-semibold text-foreground">
                        {slot.label}
                      </span>
                      <span className="mt-0.5 line-clamp-1 text-sm font-medium text-primary group-hover:hidden">
                        {booking.player}
                      </span>
                      {!isClosed && isOwner && (
                        <span className="mt-0.5 hidden text-sm font-medium text-destructive group-hover:inline">
                          Cancel ✕
                        </span>
                      )}
                      {!isClosed && !isOwner && (
                        <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Locked by {booking.owner_name || "another user"}
                        </span>
                      )}
                      {isActive && !isClosed && (
                        <span className="mt-1 text-[10px] font-bold uppercase text-primary">
                          ● Playing now
                        </span>
                      )}
                    </button>
                  )
                }

                // Vacant slot
                return (
                  <button
                    key={slot.start}
                    onClick={() => !isClosed && onBook(court, slot)}
                    disabled={isClosed}
                    title={
                      isClosedDay
                        ? "Closed on Sundays"
                        : isPast
                          ? "Past slot"
                          : "Click to book this slot"
                    }
                    className={cn(
                      "flex flex-col items-start rounded-lg border border-dashed p-2 text-left transition-colors",
                      isClosed
                        ? "border-border bg-muted/40 opacity-60"
                        : "border-success/50 bg-success/5 hover:border-success hover:bg-success/15"
                    )}
                  >
                    <span className="text-xs font-semibold text-foreground">
                      {slot.label}
                    </span>
                    <span
                      className={cn(
                        "mt-0.5 text-sm font-medium",
                        isClosed ? "text-muted-foreground" : "text-success"
                      )}
                    >
                      {isClosed ? "Closed" : "Vacant"}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
