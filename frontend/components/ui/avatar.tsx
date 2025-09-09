"use client"

import { cn } from "@/lib/utils"

interface AvatarProps {
  nickname: string
  size?: "sm" | "md" | "lg" | "xl"
  className?: string
  status?: "online" | "busy" | "idle" | "offline"
  showStatus?: boolean
}

export function Avatar({ nickname, size = "md", className, status = "online", showStatus = false }: AvatarProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-10 h-10",
    lg: "w-12 h-12",
    xl: "w-16 h-16",
  }

  const statusSizeClasses = {
    sm: "w-3 h-3",
    md: "w-3 h-3",
    lg: "w-4 h-4",
    xl: "w-5 h-5",
  }

  const avatarUrl = `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(nickname)}`

  const getStatusColor = (status: string) => {
    switch (status) {
      case "online":
        return "bg-green-500"
      case "busy":
        return "bg-red-500"
      case "idle":
        return "bg-yellow-500"
      case "offline":
        return "bg-gray-500"
      default:
        return "bg-gray-500"
    }
  }

  return (
    <div className={cn("relative rounded-full overflow-hidden flex-shrink-0", sizeClasses[size], className)}>
      <img src={avatarUrl || "/placeholder.svg"} alt={`${nickname}'s avatar`} className="w-full h-full object-cover" />
      {showStatus && (
        <div
          className={cn(
            "absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-background",
            statusSizeClasses[size],
            getStatusColor(status),
          )}
        />
      )}
    </div>
  )
}

export { Avatar as UserAvatar }
