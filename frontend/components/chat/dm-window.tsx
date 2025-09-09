"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Avatar } from "@/components/ui/avatar"
import { X, Send, Paperclip, Smile } from "lucide-react"
import { EmojiPicker } from "./emoji-picker"

interface DMMessage {
  id: string
  sender: string
  content: string
  timestamp: Date
}

interface DMWindowProps {
  user: string
  currentUser: string
  onClose: () => void
}

export function DMWindow({ user, currentUser, onClose }: DMWindowProps) {
  const [messages, setMessages] = useState<DMMessage[]>([
    {
      id: "1",
      sender: user,
      content: "Hey there! How's it going?",
      timestamp: new Date(Date.now() - 120000),
    },
  ])
  const [message, setMessage] = useState("")
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const handleSend = () => {
    if (!message.trim()) return

    const newMessage: DMMessage = {
      id: Date.now().toString(),
      sender: currentUser,
      content: message.trim(),
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, newMessage])
    setMessage("")
    setShowEmojiPicker(false)
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleEmojiSelect = (emoji: string) => {
    setMessage((prev) => prev + emoji)
    setShowEmojiPicker(false)
  }

  const formatTime = (timestamp: Date) => {
    return timestamp.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    })
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-background border border-border rounded-lg w-[500px] h-[600px] flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center space-x-3">
            <Avatar nickname={user} size="sm" />
            <div>
              <h3 className="font-semibold text-sm">{user}</h3>
              <p className="text-xs text-muted-foreground">Direct Message</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-hidden">
          <ScrollArea className="h-full">
            <div ref={scrollRef} className="p-4 space-y-4">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex space-x-3 ${msg.sender === currentUser ? "flex-row-reverse space-x-reverse" : ""}`}
                >
                  <Avatar nickname={msg.sender} size="sm" className="mt-1 flex-shrink-0" />
                  <div
                    className={`flex flex-col space-y-1 ${msg.sender === currentUser ? "items-end" : "items-start"}`}
                  >
                    <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                      <span className="font-medium">{msg.sender}</span>
                      <span>{formatTime(msg.timestamp)}</span>
                    </div>
                    <div
                      className={`max-w-[70%] rounded-lg px-3 py-2 text-sm break-words ${
                        msg.sender === currentUser
                          ? "bg-primary/80 text-primary-foreground"
                          : "bg-muted text-foreground"
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Input */}
        <div className="p-4 border-t border-border relative">
          {showEmojiPicker && (
            <div className="absolute bottom-full left-4 mb-2">
              <EmojiPicker onEmojiSelect={handleEmojiSelect} onClose={() => setShowEmojiPicker(false)} />
            </div>
          )}

          <div className="flex space-x-2">
            <Input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={`Message ${user}...`}
              className="flex-1"
              maxLength={500}
            />
            <Button
              onClick={() => setShowEmojiPicker(!showEmojiPicker)}
              variant="outline"
              size="sm"
              className="px-3 hover:scale-105 transition-transform"
            >
              <Smile className="w-4 h-4" />
            </Button>
            <Button
              onClick={() => console.log("Attachment clicked")}
              variant="outline"
              size="sm"
              className="px-3 hover:scale-105 transition-transform"
            >
              <Paperclip className="w-4 h-4" />
            </Button>
            <Button
              onClick={handleSend}
              disabled={!message.trim()}
              size="sm"
              className="px-3 hover:scale-105 transition-transform"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
