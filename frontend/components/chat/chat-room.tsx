"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Header } from "@/components/layout/header"
import { ChatArea } from "./chat-area"
import { UsersList } from "./users-list"
import { MessageInput } from "./message-input"
import { RoomSelector } from "./room-selector"
import { useToast } from "@/components/ui/toast"
import { CommandProcessor } from "./command-processor"
import { DMWindow } from "./dm-window"
import { useAuth } from "@/lib/auth-context"
import { useWebSocket } from "@/hooks/use-websocket"
import { apiClient } from "@/lib/api-client"
import type { WebSocketMessage } from "@/lib/websocket-client"

interface Message {
  id: string
  user: string
  content: string
  timestamp: Date
  age: string
  type?: "user" | "system" | "loading" | "error"
  loading?: boolean
  room: string
}

interface User {
  id: string
  nickname: string
  age: string
  isOnline: boolean
  status?: string
}

interface Room {
  id: string
  name: string
  userCount: number
  creator?: string
}

export function ChatRoom() {
  const [messages, setMessages] = useState<Message[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [friends, setFriends] = useState<string[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [currentRoom, setCurrentRoom] = useState("general")
  const [currentRoomId, setCurrentRoomId] = useState<number>(1)
  const [dmUser, setDmUser] = useState<string | null>(null)
  const [hasShownWelcome, setHasShownWelcome] = useState(false)
  const router = useRouter()
  const { addToast } = useToast()
  const { user, isAuthenticated, logout } = useAuth()
  const { isConnected, sendMessage, onMessage } = useWebSocket()

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/")
    }
  }, [isAuthenticated, router])

  useEffect(() => {
    if (isAuthenticated && user) {
      loadRooms()
      loadFriends()

      if (!hasShownWelcome) {
        setTimeout(() => {
          addToast({
            type: "info",
            title: "Welcome to the chat!",
            description: `You joined as ${user.nickname}`,
          })
          setHasShownWelcome(true)
        }, 500)
      }
    }
  }, [isAuthenticated, user, hasShownWelcome, addToast])

  useEffect(() => {
    if (currentRoomId) {
      loadMessages(currentRoomId)
    }
  }, [currentRoomId])

  useEffect(() => {
    if (!isConnected) return

    const unsubscribe = onMessage((message: WebSocketMessage) => {
      switch (message.type) {
        case "message":
          const newMessage: Message = {
            id: message.data.id.toString(),
            user: message.data.sender_nickname,
            content: message.data.content,
            timestamp: new Date(message.data.created_at),
            age: message.data.sender_age || "",
            type: "user",
            room: message.data.room_name,
          }
          setMessages((prev) => [...prev, newMessage])
          break

        case "user_joined":
          setUsers((prev) => {
            const exists = prev.find((u) => u.id === message.data.id.toString())
            if (!exists) {
              const joinMessage: Message = {
                id: `join-${Date.now()}`,
                user: "System",
                content: `${message.data.nickname} joined the chat`,
                timestamp: new Date(),
                age: "",
                type: "system",
                room: currentRoom,
              }
              setMessages((prevMessages) => [...prevMessages, joinMessage])

              return [
                ...prev,
                {
                  id: message.data.id.toString(),
                  nickname: message.data.nickname,
                  age: message.data.age,
                  isOnline: true,
                  status: message.data.status || "online",
                },
              ]
            }
            return prev
          })
          break

        case "user_left":
          setUsers((prev) => prev.filter((u) => u.id !== message.data.id.toString()))
          const leaveMessage: Message = {
            id: `leave-${Date.now()}`,
            user: "System",
            content: `${message.data.nickname} left the chat`,
            timestamp: new Date(),
            age: "",
            type: "system",
            room: currentRoom,
          }
          setMessages((prevMessages) => [...prevMessages, leaveMessage])
          break

        case "room_created":
          const newRoom: Room = {
            id: message.data.id.toString(),
            name: message.data.name,
            userCount: 1,
            creator: message.data.creator_nickname,
          }
          setRooms((prev) => [...prev, newRoom])
          addToast({
            type: "success",
            title: "Room Created",
            description: `Room #${message.data.name} was created`,
          })
          break

        case "command_response":
          setMessages((prev) =>
            prev.map((msg) =>
              msg.loading
                ? {
                    ...msg,
                    content: message.data.content,
                    type: message.data.success ? "system" : "error",
                    loading: false,
                  }
                : msg,
            ),
          )
          break
      }
    })

    return unsubscribe
  }, [isConnected, onMessage, currentRoom, addToast])

  const loadRooms = async () => {
    const response = await apiClient.getRooms()
    if (response.data) {
      const roomsData = response.data.map((room: any) => ({
        id: room.id.toString(),
        name: room.name,
        userCount: room.user_count || 0,
        creator: room.creator_nickname,
      }))
      setRooms(roomsData)

      // Join general room by default
      const generalRoom = roomsData.find((r: Room) => r.name === "general")
      if (generalRoom) {
        setCurrentRoomId(Number.parseInt(generalRoom.id))
        await apiClient.joinRoom(Number.parseInt(generalRoom.id))
      }
    }
  }

  const loadMessages = async (roomId: number) => {
    const response = await apiClient.getMessages(roomId)
    if (response.data) {
      const messagesData = response.data.map((msg: any) => ({
        id: msg.id.toString(),
        user: msg.sender_nickname,
        content: msg.content,
        timestamp: new Date(msg.created_at),
        age: msg.sender_age || "",
        type: "user" as const,
        room: msg.room_name,
      }))
      setMessages(messagesData)
    }
  }

  const loadFriends = async () => {
    const response = await apiClient.getFriends()
    if (response.data) {
      setFriends(response.data.map((friend: any) => friend.nickname))
    }
  }

  const handleRoomChange = async (roomName: string) => {
    const room = rooms.find((r) => r.name === roomName)
    if (room) {
      setCurrentRoom(roomName)
      setCurrentRoomId(Number.parseInt(room.id))

      // Join the room via API
      await apiClient.joinRoom(Number.parseInt(room.id))

      addToast({
        type: "info",
        title: "Room Changed",
        description: `Switched to #${roomName}`,
      })
    }
  }

  const handleCreateRoom = async (roomName: string) => {
    const response = await apiClient.createRoom(roomName)
    if (response.data) {
      // Room will be added via WebSocket message
      setCurrentRoom(roomName)
      setCurrentRoomId(response.data.id)
    }
  }

  const handleSendMessage = async (content: string) => {
    if (!user || !content.trim()) return

    if (CommandProcessor.isCommand(content)) {
      const loadingId = Date.now().toString()
      setMessages((prev) => [
        ...prev,
        {
          id: loadingId,
          user: "System",
          content: "Processing command...",
          timestamp: new Date(),
          age: "",
          type: "loading",
          loading: true,
          room: currentRoom,
        },
      ])

      sendMessage({
        type: "command",
        room_id: currentRoomId,
        content: content,
      })
    } else {
      sendMessage({
        type: "message",
        room_id: currentRoomId,
        content: content.trim(),
      })
    }
  }

  const handleEditMessage = (messageId: string, newContent: string) => {
    setMessages((prev) =>
      prev.map((message) => (message.id === messageId ? { ...message, content: newContent } : message)),
    )
    addToast({
      type: "success",
      title: "Message edited",
      description: "Your message has been updated",
    })
  }

  const handleDeleteMessage = (messageId: string) => {
    setMessages((prev) => prev.filter((message) => message.id !== messageId))
    addToast({
      type: "info",
      title: "Message deleted",
      description: "Your message has been removed",
    })
  }

  const handleUserAction = async (action: string, targetUser: string) => {
    const targetUserData = users.find((u) => u.nickname === targetUser)
    if (!targetUserData) return

    const userId = Number.parseInt(targetUserData.id)

    switch (action) {
      case "dm":
        setDmUser(targetUser)
        break
      case "friend":
        if (!friends.includes(targetUser)) {
          const response = await apiClient.addFriend(userId)
          if (response.data) {
            setFriends((prev) => [...prev, targetUser])
            addToast({
              type: "success",
              title: "Friend Added",
              description: `${targetUser} has been added to your friends`,
            })
          }
        } else {
          addToast({
            type: "info",
            title: "Already Friends",
            description: `${targetUser} is already in your friends list`,
          })
        }
        break
      case "block":
        const blockResponse = await apiClient.blockUser(userId)
        if (blockResponse.data) {
          addToast({
            type: "error",
            title: "User Blocked",
            description: `${targetUser} has been blocked`,
          })
        }
        break
      case "mute":
        addToast({
          type: "info",
          title: "User Muted",
          description: `${targetUser} has been muted`,
        })
        break
    }
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-foreground mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading chat...</p>
        </div>
      </div>
    )
  }

  const roomMessages = messages.filter((message) => message.room === currentRoom)
  const currentRoomData = rooms.find((room) => room.name === currentRoom)

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header currentUser={user} />

      <main className="flex-1 flex overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col min-h-0">
          <RoomSelector
            currentRoom={currentRoom}
            rooms={rooms}
            onRoomChange={handleRoomChange}
            onCreateRoom={handleCreateRoom}
          />
          <ChatArea
            messages={roomMessages}
            currentUser={user?.nickname}
            users={users}
            rooms={rooms}
            currentRoom={currentRoom}
            currentRoomData={currentRoomData}
            onEditMessage={handleEditMessage}
            onDeleteMessage={handleDeleteMessage}
            onRoomChange={handleRoomChange}
          />
          <MessageInput onSendMessage={handleSendMessage} users={users} />
        </div>

        {/* Users List */}
        <UsersList
          users={users}
          friends={friends}
          currentUser={user?.nickname}
          currentRoomData={currentRoomData}
          onUserAction={handleUserAction}
        />
      </main>

      {dmUser && <DMWindow user={dmUser} currentUser={user?.nickname || ""} onClose={() => setDmUser(null)} />}
    </div>
  )
}
