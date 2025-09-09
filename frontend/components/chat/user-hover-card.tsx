"use client"

import { useState, useEffect } from "react"
import { Avatar } from "../ui/avatar"

interface UserHoverCardProps {
  user: {
    nickname: string
    age: string
    status: "online" | "busy" | "idle" | "offline"
    isOnline: boolean
  }
  position: { x: number; y: number }
  onClose: () => void
}

export function UserHoverCard({ user, position, onClose }: UserHoverCardProps) {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setIsVisible(true), 500) // Show after 500ms hover
    return () => clearTimeout(timer)
  }, [])

  if (!isVisible) return null

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online":
        return "bg-green-500"
      case "busy":
        return "bg-red-500"
      case "idle":
        return "bg-yellow-500"
      default:
        return "bg-gray-500"
    }
  }

  const getStatusText = (status: string) => {
    if (!status) return "Unknown"
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  return (
    <div
      className="fixed z-50 bg-background border border-border rounded-lg shadow-lg p-4 min-w-[200px] max-w-[300px]"
      style={{ left: position.x, top: position.y }}
      onMouseLeave={onClose}
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="relative">
          <Avatar nickname={user.nickname} size="lg" />
          <div
            className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-background ${getStatusColor(user.status)}`}
          />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">{user.nickname}</h3>
          <p className="text-sm text-muted-foreground">{getStatusText(user.status)}</p>
        </div>
      </div>
      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Age Group:</span>
          <span className="text-foreground">{user.age}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Status:</span>
          <span className="text-foreground">{user.isOnline ? "Online" : "Offline"}</span>
        </div>
      </div>
    </div>
  )
}
