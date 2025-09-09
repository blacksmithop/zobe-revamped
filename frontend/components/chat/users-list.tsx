"use client"

import type React from "react"

import { useState } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChevronDown, ChevronRight, Users, Heart, Crown } from "lucide-react"
import { Avatar } from "@/components/ui/avatar"
import { UserContextMenu } from "./user-context-menu"

interface User {
  id: string
  nickname: string
  age: string
  isOnline: boolean
}

interface Room {
  id: string
  name: string
  userCount: number
  creator?: string
}

interface UsersListProps {
  users: User[]
  friends: string[]
  currentUser?: string
  currentRoomData?: Room // Added current room data to show moderator status
  onUserAction?: (action: string, user: string) => void
}

export function UsersList({ users, friends, currentUser, currentRoomData, onUserAction }: UsersListProps) {
  const [onlineCollapsed, setOnlineCollapsed] = useState(false)
  const [friendsCollapsed, setFriendsCollapsed] = useState(false)
  const [offlineCollapsed, setOfflineCollapsed] = useState(false)
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    user: string
  } | null>(null)

  const getAgeColor = (age: string) => {
    switch (age) {
      case "18-20":
        return "bg-blue-500/10 text-blue-500 border-blue-500/20"
      case "21-25":
        return "bg-green-500/10 text-green-500 border-green-500/20"
      case "26+":
        return "bg-purple-500/10 text-purple-500 border-purple-500/20"
      default:
        return "bg-muted text-muted-foreground"
    }
  }

  const handleUserRightClick = (e: React.MouseEvent, user: User) => {
    if (user.nickname === currentUser) return // Don't show menu for current user
    e.preventDefault()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      user: user.nickname,
    })
  }

  const isRoomModerator = (nickname: string) => {
    return currentRoomData?.creator === nickname
  }

  const onlineUsers = users.filter((user) => user.isOnline)
  const offlineUsers = users.filter((user) => !user.isOnline)
  const friendUsers = users.filter((user) => friends.includes(user.nickname))

  return (
    <div className="w-64 border-l border-border bg-muted/30 flex flex-col">
      {/* Friends Section */}
      {friendUsers.length > 0 && (
        <div className="p-4 border-b border-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setFriendsCollapsed(!friendsCollapsed)}
            className="w-full justify-between p-0 h-auto font-semibold text-sm hover:bg-transparent"
          >
            <div className="flex items-center space-x-2">
              <Heart className="w-4 h-4 text-red-500" />
              <span>Friends ({friendUsers.length})</span>
            </div>
            {friendsCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      )}

      {/* Online Users Section */}
      <div className="p-4 border-b border-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setOnlineCollapsed(!onlineCollapsed)}
          className="w-full justify-between p-0 h-auto font-semibold text-sm hover:bg-transparent"
        >
          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-green-500" />
            <span>Online ({onlineUsers.length})</span>
          </div>
          {onlineCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </div>

      {/* Scroll Area */}
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {/* Friends List Display */}
          {friendUsers.length > 0 &&
            !friendsCollapsed &&
            friendUsers.map((user) => (
              <div
                key={`friend-${user.id}`}
                className={`flex items-center justify-between p-2 rounded-md hover:bg-muted/50 transition-colors cursor-pointer border border-red-500/20 bg-red-500/5 ${
                  user.nickname === currentUser ? "bg-primary/10 border border-primary/20" : ""
                }`}
                onContextMenu={(e) => handleUserRightClick(e, user)}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <div
                    className={`w-2 h-2 rounded-full flex-shrink-0 ${user.isOnline ? "bg-green-500" : "bg-muted-foreground"}`}
                  />
                  <Avatar nickname={user.nickname} size="sm" status={user.isOnline ? "online" : "offline"} />
                  <div className="flex items-center space-x-1 min-w-0">
                    <span className="text-sm font-medium truncate">
                      {user.nickname}
                      {user.nickname === currentUser && (
                        <span className="text-xs text-muted-foreground ml-1">(you)</span>
                      )}
                    </span>
                    {isRoomModerator(user.nickname) && (
                      <Crown className="w-3 h-3 text-yellow-500 flex-shrink-0" title="Room Moderator" />
                    )}
                  </div>
                </div>
                <Badge variant="outline" className={`text-xs ${getAgeColor(user.age)}`}>
                  {user.age}
                </Badge>
              </div>
            ))}

          {/* Online Users */}
          {!onlineCollapsed &&
            onlineUsers.map((user) => (
              <div
                key={user.id}
                className={`flex items-center justify-between p-2 rounded-md hover:bg-muted/50 transition-colors cursor-pointer ${
                  user.nickname === currentUser ? "bg-primary/10 border border-primary/20" : ""
                }`}
                onContextMenu={(e) => handleUserRightClick(e, user)}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <div className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0" />
                  <Avatar nickname={user.nickname} size="sm" status="online" />
                  <div className="flex items-center space-x-1 min-w-0">
                    <span className="text-sm font-medium truncate">
                      {user.nickname}
                      {user.nickname === currentUser && (
                        <span className="text-xs text-muted-foreground ml-1">(you)</span>
                      )}
                    </span>
                    {isRoomModerator(user.nickname) && (
                      <Crown className="w-3 h-3 text-yellow-500 flex-shrink-0" title="Room Moderator" />
                    )}
                  </div>
                </div>
                <Badge variant="outline" className={`text-xs ${getAgeColor(user.age)}`}>
                  {user.age}
                </Badge>
              </div>
            ))}

          {/* Offline Users */}
          {offlineUsers.length > 0 && (
            <>
              <div className="pt-4 pb-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOfflineCollapsed(!offlineCollapsed)}
                  className="w-full justify-between p-0 h-auto text-xs font-medium text-muted-foreground uppercase tracking-wide hover:bg-transparent"
                >
                  <span>Offline ({offlineUsers.length})</span>
                  {offlineCollapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                </Button>
              </div>
              {!offlineCollapsed &&
                offlineUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 rounded-md opacity-60 cursor-pointer hover:bg-muted/30"
                    onContextMenu={(e) => handleUserRightClick(e, user)}
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full flex-shrink-0" />
                      <Avatar nickname={user.nickname} size="sm" status="offline" />
                      <div className="flex items-center space-x-1 min-w-0">
                        <span className="text-sm truncate">{user.nickname}</span>
                        {isRoomModerator(user.nickname) && (
                          <Crown className="w-3 h-3 text-yellow-500/60 flex-shrink-0" title="Room Moderator" />
                        )}
                      </div>
                    </div>
                    <Badge variant="outline" className={`text-xs ${getAgeColor(user.age)}`}>
                      {user.age}
                    </Badge>
                  </div>
                ))}
            </>
          )}
        </div>
      </ScrollArea>

      {/* Context Menu */}
      {contextMenu && (
        <UserContextMenu
          user={contextMenu.user}
          position={{ x: contextMenu.x, y: contextMenu.y }}
          onClose={() => setContextMenu(null)}
          onAction={(action, user) => {
            onUserAction?.(action, user)
            setContextMenu(null)
          }}
        />
      )}
    </div>
  )
}
