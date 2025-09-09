"use client"

import type React from "react"

import { useEffect, useRef, useState } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar } from "@/components/ui/avatar"
import { MessageContextMenu } from "./message-context-menu"
import { CommandCard } from "./command-card"
import { MentionModal } from "./mention-modal"
import { UserHoverCard } from "./user-hover-card"
import { Crown } from "lucide-react"

interface Message {
  id: string
  user: string
  content: string
  timestamp: Date
  age: string
  type?: "user" | "system" | "loading" | "error"
  loading?: boolean
}

interface Room {
  id: string
  name: string
  userCount: number
  creator?: string
}

interface ChatAreaProps {
  messages: Message[]
  currentUser?: string
  users?: any[]
  rooms?: Room[] // Added rooms prop for room linking
  currentRoom?: string
  currentRoomData?: Room // Added current room data for moderation
  onEditMessage?: (messageId: string, newContent: string) => void
  onDeleteMessage?: (messageId: string) => void
  onRoomChange?: (roomName: string) => void // Added room change handler
}

export function ChatArea({
  messages,
  currentUser,
  users = [],
  rooms = [],
  currentRoom,
  currentRoomData,
  onEditMessage,
  onDeleteMessage,
  onRoomChange,
}: ChatAreaProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [contextMenu, setContextMenu] = useState<{
    x: number
    y: number
    messageId: string
    isOwnMessage: boolean
    content: string
  } | null>(null)
  const [mentionModal, setMentionModal] = useState<{
    isOpen: boolean
    mentionedBy: string
    message: string
  }>({ isOpen: false, mentionedBy: "", message: "" })
  const [hoverCard, setHoverCard] = useState<{
    user: any
    position: { x: number; y: number }
  } | null>(null)
  const [hoverTimeout, setHoverTimeout] = useState<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  useEffect(() => {
    if (!currentUser) return

    const latestMessage = messages[messages.length - 1]
    if (
      latestMessage &&
      latestMessage.user !== currentUser &&
      latestMessage.content.toLowerCase().includes(`@${currentUser.toLowerCase()}`)
    ) {
      setMentionModal({
        isOpen: true,
        mentionedBy: latestMessage.user,
        message: latestMessage.content,
      })
    }
  }, [messages, currentUser])

  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
  }

  const getAgeColor = (age: string) => {
    switch (age) {
      case "18-20":
        return "text-blue-500"
      case "21-25":
        return "text-green-500"
      case "26+":
        return "text-purple-500"
      default:
        return "text-muted-foreground"
    }
  }

  const highlightMentions = (content: string) => {
    const mentionRegex = /@(\w+)/g
    const roomRegex = /#(\w+)/g // Added regex for room mentions

    // First handle room mentions
    const processedContent = content.replace(roomRegex, (match, roomName) => {
      const roomExists = rooms.some((room) => room.name === roomName)
      if (roomExists && onRoomChange) {
        return `<span class="room-link" data-room="${roomName}">${match}</span>`
      }
      return match
    })

    // Then handle user mentions
    return processedContent.split(mentionRegex).map((part, index) => {
      if (index % 2 === 1) {
        const isCurrentUser = part.toLowerCase() === currentUser?.toLowerCase()
        return (
          <span
            key={index}
            className={`font-semibold ${isCurrentUser ? "text-blue-400 bg-blue-400/10 px-1 rounded" : "text-green-400"}`}
          >
            @{part}
          </span>
        )
      }
      // Handle room links in the processed content
      if (part.includes('<span class="room-link"')) {
        return (
          <span
            key={index}
            dangerouslySetInnerHTML={{ __html: part }}
            onClick={(e) => {
              const target = e.target as HTMLElement
              if (target.classList.contains("room-link")) {
                const roomName = target.getAttribute("data-room")
                if (roomName && onRoomChange) {
                  onRoomChange(roomName)
                }
              }
            }}
            className="cursor-pointer"
          />
        )
      }
      return part
    })
  }

  const handleRightClick = (e: React.MouseEvent, message: Message) => {
    e.preventDefault()
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      messageId: message.id,
      isOwnMessage: message.user === currentUser,
      content: message.content,
    })
  }

  const handleCopy = () => {
    if (contextMenu) {
      navigator.clipboard.writeText(contextMenu.content)
    }
  }

  const handleEdit = () => {
    if (contextMenu && onEditMessage) {
      const newContent = prompt("Edit message:", contextMenu.content)
      if (newContent && newContent.trim() !== contextMenu.content) {
        onEditMessage(contextMenu.messageId, newContent.trim())
      }
    }
  }

  const handleDelete = () => {
    if (contextMenu && onDeleteMessage) {
      if (confirm("Are you sure you want to delete this message?")) {
        onDeleteMessage(contextMenu.messageId)
      }
    }
  }

  const getUserStatus = (nickname: string) => {
    const user = users.find((u) => u.nickname === nickname)
    return user?.status || "offline"
  }

  const handleUserHover = (e: React.MouseEvent, nickname: string) => {
    const user = users.find((u) => u.nickname === nickname)
    if (!user) return

    if (hoverTimeout) clearTimeout(hoverTimeout)

    const timeout = setTimeout(() => {
      setHoverCard({
        user,
        position: { x: e.clientX + 10, y: e.clientY - 50 },
      })
    }, 500)

    setHoverTimeout(timeout)
  }

  const handleUserHoverLeave = () => {
    if (hoverTimeout) {
      clearTimeout(hoverTimeout)
      setHoverTimeout(null)
    }
    setTimeout(() => {
      setHoverCard(null)
    }, 200)
  }

  return (
    <div className="flex-1 overflow-hidden">
      <ScrollArea className="h-full">
        <div ref={scrollRef} className="p-4 space-y-4">
          {messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-muted-foreground">
              <p>No messages yet. Start the conversation!</p>
            </div>
          ) : (
            messages.map((message) => {
              if (message.type === "system") {
                return (
                  <div key={message.id} className="flex justify-center my-2">
                    <span className="text-xs text-muted-foreground/60 px-2 py-1">{message.content}</span>
                  </div>
                )
              }

              if (message.type && message.type !== "user") {
                return (
                  <CommandCard
                    key={message.id}
                    type={message.type as "loading" | "error"}
                    content={message.content}
                    loading={message.loading}
                  />
                )
              }

              const isRoomModerator = currentRoomData?.creator === message.user

              return (
                <div
                  key={message.id}
                  className={`flex space-x-3 ${message.user === currentUser ? "flex-row-reverse space-x-reverse" : ""}`}
                >
                  <div onMouseEnter={(e) => handleUserHover(e, message.user)} onMouseLeave={handleUserHoverLeave}>
                    <Avatar
                      nickname={message.user}
                      size="md"
                      className="mt-1 flex-shrink-0 cursor-pointer"
                      status={getUserStatus(message.user)}
                      showStatus={true}
                    />
                  </div>
                  <div
                    className={`flex flex-col space-y-1 min-w-0 ${message.user === currentUser ? "items-end" : "items-start"}`}
                  >
                    <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                      <div className="flex items-center space-x-1">
                        <span className={`font-medium ${getAgeColor(message.age)}`}>{message.user}</span>
                        {isRoomModerator && <Crown className="w-3 h-3 text-yellow-500" title="Room Moderator" />}
                      </div>
                      <span className="text-xs">{formatTime(message.timestamp)}</span>
                    </div>
                    <div
                      className={`min-w-[100px] max-w-[400px] rounded-lg px-3 py-2 text-sm cursor-pointer break-words ${
                        message.user === currentUser ? "bg-blue-600 text-white" : "bg-gray-700 text-gray-100"
                      }`}
                      onContextMenu={(e) => handleRightClick(e, message)}
                    >
                      {highlightMentions(message.content)}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      </ScrollArea>

      <MessageContextMenu
        x={contextMenu?.x || 0}
        y={contextMenu?.y || 0}
        isVisible={!!contextMenu}
        isOwnMessage={contextMenu?.isOwnMessage || false}
        onClose={() => setContextMenu(null)}
        onCopy={handleCopy}
        onEdit={contextMenu?.isOwnMessage ? handleEdit : undefined}
        onDelete={contextMenu?.isOwnMessage ? handleDelete : undefined}
      />

      <MentionModal
        isOpen={mentionModal.isOpen}
        onClose={() => setMentionModal((prev) => ({ ...prev, isOpen: false }))}
        mentionedBy={mentionModal.mentionedBy}
        message={mentionModal.message}
      />

      {hoverCard && (
        <div
          className="fixed z-50"
          style={{ left: hoverCard.position.x, top: hoverCard.position.y }}
          onMouseEnter={() => {
            if (hoverTimeout) clearTimeout(hoverTimeout)
          }}
          onMouseLeave={handleUserHoverLeave}
        >
          <UserHoverCard user={hoverCard.user} position={hoverCard.position} onClose={() => setHoverCard(null)} />
        </div>
      )}
    </div>
  )
}
