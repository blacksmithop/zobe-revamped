"use client"

import { useRef, useEffect } from "react"
import { MessageCircle, UserPlus, Ban, VolumeX, UserCheck, Volume2 } from "lucide-react"

interface UserContextMenuProps {
  user: string
  userId: number
  position: { x: number; y: number }
  onClose: () => void
  onAction: (action: string, userId: number, user: string) => void
  isBlocked?: boolean
  isMuted?: boolean
  isFriend?: boolean
}

export function UserContextMenu({
  user,
  userId,
  position,
  onClose,
  onAction,
  isBlocked,
  isMuted,
  isFriend,
}: UserContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [onClose])

  const menuItems = [
    { icon: MessageCircle, label: "Send DM", action: "dm", color: "text-blue-400" },
    {
      icon: UserPlus,
      label: isFriend ? "Already Friends" : "Add Friend",
      action: "friend",
      color: isFriend ? "text-muted-foreground" : "text-green-400",
      disabled: isFriend,
    },
    {
      icon: isBlocked ? UserCheck : Ban,
      label: isBlocked ? "Unblock" : "Block",
      action: isBlocked ? "unblock" : "block",
      color: isBlocked ? "text-green-400" : "text-red-400",
    },
    {
      icon: isMuted ? Volume2 : VolumeX,
      label: isMuted ? "Unmute" : "Mute",
      action: isMuted ? "unmute" : "mute",
      color: isMuted ? "text-green-400" : "text-yellow-400",
    },
  ]

  return (
    <div
      ref={menuRef}
      className="fixed z-50 bg-background border border-border rounded-lg shadow-lg py-2 min-w-[150px]"
      style={{ left: position.x, top: position.y }}
    >
      <div className="px-3 py-2 text-sm font-medium text-muted-foreground border-b border-border">{user}</div>
      {menuItems.map((item) => (
        <button
          key={item.action}
          onClick={() => {
            if (!item.disabled) {
              onAction(item.action, userId, user)
            }
            onClose()
          }}
          disabled={item.disabled}
          className={`w-full flex items-center gap-3 px-3 py-2 text-sm transition-colors ${
            item.disabled ? "cursor-not-allowed opacity-50" : "hover:bg-muted cursor-pointer"
          }`}
        >
          <item.icon className={`w-4 h-4 ${item.color}`} />
          <span>{item.label}</span>
        </button>
      ))}
    </div>
  )
}
