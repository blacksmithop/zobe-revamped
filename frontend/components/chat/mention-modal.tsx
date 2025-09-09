"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"

interface MentionModalProps {
  isOpen: boolean
  onClose: () => void
  mentionedBy: string
  message: string
}

export function MentionModal({ isOpen, onClose, mentionedBy, message }: MentionModalProps) {
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null)

  useEffect(() => {
    if (isOpen) {
      // Play notification sound
      playNotificationSound()
    }
  }, [isOpen])

  const playNotificationSound = () => {
    try {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)()
      const oscillator = context.createOscillator()
      const gainNode = context.createGain()

      oscillator.connect(gainNode)
      gainNode.connect(context.destination)

      oscillator.frequency.setValueAtTime(800, context.currentTime)
      oscillator.frequency.setValueAtTime(600, context.currentTime + 0.1)

      gainNode.gain.setValueAtTime(0.3, context.currentTime)
      gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.3)

      oscillator.start(context.currentTime)
      oscillator.stop(context.currentTime + 0.3)
    } catch (error) {
      console.log("Could not play notification sound")
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg p-6 max-w-md w-full mx-4 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-blue-400">You were mentioned!</h3>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{mentionedBy}</span> mentioned you:
          </p>
          <div className="bg-muted p-3 rounded-md">
            <p className="text-sm">{message}</p>
          </div>
        </div>
        <div className="flex justify-end mt-4">
          <Button onClick={onClose} size="sm">
            Got it
          </Button>
        </div>
      </div>
    </div>
  )
}
