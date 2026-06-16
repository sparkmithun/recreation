import { useState } from "react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { Game, Slot } from "@/lib/api"

interface BookingTarget {
  game: Game
  court: number
  slot: Slot
}

interface BookingDialogProps {
  target: BookingTarget | null
  dateLabel: string
  onClose: () => void
  onConfirm: (player: string) => Promise<void>
}

export function BookingDialog({
  target,
  dateLabel,
  onClose,
  onConfirm,
}: BookingDialogProps) {
  const [player, setPlayer] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const open = target !== null

  function reset() {
    setPlayer("")
    setError(null)
    setSaving(false)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const name = player.trim()
    if (!name) {
      setError("Please enter the player's name.")
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onConfirm(name)
      reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to book slot")
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) {
          reset()
          onClose()
        }
      }}
    >
      <DialogContent>
        {target && (
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="text-2xl">{target.game.icon}</span>
                Book {target.game.name}
              </DialogTitle>
              <DialogDescription>
                {target.game.unit} {target.court} &middot; {dateLabel} &middot;{" "}
                {target.slot.label}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-2 py-4">
              <Label htmlFor="player">Player / Team name</Label>
              <Input
                id="player"
                placeholder="e.g. Ravi from Dept. R&D"
                value={player}
                autoFocus
                maxLength={60}
                onChange={(e) => setPlayer(e.target.value)}
              />
              {error && (
                <p className="text-sm font-medium text-destructive">{error}</p>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  reset()
                  onClose()
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Booking…" : "Confirm Booking"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
