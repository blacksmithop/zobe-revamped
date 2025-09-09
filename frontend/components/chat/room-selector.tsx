"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ChevronDown, Plus, Hash } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

interface Room {
  id: string
  name: string
  userCount: number
}

interface RoomSelectorProps {
  currentRoom: string
  rooms: Room[]
  onRoomChange: (roomName: string) => void
  onCreateRoom: (roomName: string) => void
}

export function RoomSelector({ currentRoom, rooms, onRoomChange, onCreateRoom }: RoomSelectorProps) {
  const [isCreating, setIsCreating] = useState(false)
  const [newRoomName, setNewRoomName] = useState("")

  const handleCreateRoom = () => {
    if (newRoomName.trim() && !rooms.find((r) => r.name === newRoomName.trim())) {
      onCreateRoom(newRoomName.trim())
      setNewRoomName("")
      setIsCreating(false)
    }
  }

  const currentRoomData = rooms.find((r) => r.name === currentRoom)

  return (
    <div className="p-4 border-b border-border bg-muted/20">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="w-full justify-between p-2 h-auto">
            <div className="flex items-center space-x-2">
              <Hash className="w-4 h-4 text-muted-foreground" />
              <span className="font-semibold">{currentRoom}</span>
              <Badge variant="secondary" className="text-xs">
                {currentRoomData?.userCount || 0}
              </Badge>
            </div>
            <ChevronDown className="w-4 h-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="start">
          {rooms.map((room) => (
            <DropdownMenuItem
              key={room.id}
              onClick={() => onRoomChange(room.name)}
              className={`flex items-center justify-between ${room.name === currentRoom ? "bg-primary/10" : ""}`}
            >
              <div className="flex items-center space-x-2">
                <Hash className="w-4 h-4" />
                <span>{room.name}</span>
              </div>
              <Badge variant="secondary" className="text-xs">
                {room.userCount}
              </Badge>
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          {isCreating ? (
            <div className="p-2 space-y-2">
              <Input
                placeholder="Room name..."
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreateRoom()
                  if (e.key === "Escape") setIsCreating(false)
                }}
                autoFocus
              />
              <div className="flex space-x-1">
                <Button size="sm" onClick={handleCreateRoom}>
                  Create
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setIsCreating(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <DropdownMenuItem onClick={() => setIsCreating(true)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Room
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
