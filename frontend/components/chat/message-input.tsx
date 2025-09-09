"use client"

import { useState, useRef, useEffect, type KeyboardEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Send, Paperclip, Smile } from "lucide-react"
import { EmojiPicker } from "./emoji-picker"

interface MessageInputProps {
  onSendMessage: (message: string) => void
  users: Array<{ nickname: string }>
}

export function MessageInput({ onSendMessage, users }: MessageInputProps) {
  const [message, setMessage] = useState("")
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [selectedSuggestion, setSelectedSuggestion] = useState(0)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const value = message.toLowerCase()
    const words = message.split(" ")
    const currentWord = words[words.length - 1]

    if (currentWord.startsWith("/")) {
      // Command suggestions
      const commands = ["/help", "/whoami", "/time", "/ping"]
      const filtered = commands.filter((cmd) => cmd.startsWith(currentWord))
      setSuggestions(filtered)
      setShowSuggestions(filtered.length > 0)
    } else if (currentWord.startsWith("@")) {
      // User mention suggestions
      const query = currentWord.slice(1).toLowerCase()
      const filtered = users.filter((u) => u.nickname.toLowerCase().includes(query)).map((u) => `@${u.nickname}`)
      setSuggestions(filtered)
      setShowSuggestions(filtered.length > 0 && query.length > 0)
    } else {
      setShowSuggestions(false)
    }
    setSelectedSuggestion(0)
  }, [message, users])

  const handleSend = () => {
    if (message.trim()) {
      onSendMessage(message)
      setMessage("")
      setShowSuggestions(false)
      setShowEmojiPicker(false)
    }
  }

  const handleKeyPress = (e: KeyboardEvent<HTMLInputElement>) => {
    if (showSuggestions) {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setSelectedSuggestion((prev) => Math.min(prev + 1, suggestions.length - 1))
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setSelectedSuggestion((prev) => Math.max(prev - 1, 0))
      } else if (e.key === "Tab") {
        e.preventDefault()
        applySuggestion(suggestions[selectedSuggestion])
        return
      } else if (e.key === "Escape") {
        setShowSuggestions(false)
        return
      }
    }

    if (e.key === "Enter" && !e.shiftKey && !showSuggestions) {
      e.preventDefault()
      handleSend()
    }
  }

  const applySuggestion = (suggestion: string) => {
    const words = message.split(" ")
    words[words.length - 1] = suggestion + " "
    setMessage(words.join(" "))
    setShowSuggestions(false)
    inputRef.current?.focus()
  }

  const handleEmojiSelect = (emoji: string) => {
    setMessage((prev) => prev + emoji)
    setShowEmojiPicker(false)
    inputRef.current?.focus()
  }

  const handleAttachment = () => {
    console.log("Attachment clicked")
  }

  return (
    <div className="p-4 border-t border-border bg-background relative">
      {showSuggestions && (
        <div className="absolute bottom-full left-4 right-4 mb-2 bg-background border border-border rounded-lg shadow-lg max-h-40 overflow-y-auto z-10">
          {suggestions.map((suggestion, index) => (
            <button
              key={suggestion}
              onClick={() => applySuggestion(suggestion)}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-muted transition-colors ${
                index === selectedSuggestion ? "bg-muted" : ""
              }`}
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}

      {showEmojiPicker && (
        <div className="absolute bottom-full left-4 mb-2">
          <EmojiPicker onEmojiSelect={handleEmojiSelect} onClose={() => setShowEmojiPicker(false)} />
        </div>
      )}

      <div className="flex space-x-2">
        <Input
          ref={inputRef}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyPress}
          placeholder="Type your message... (try /help or @username)"
          className="flex-1"
          maxLength={500}
        />
        <Button
          onClick={() => setShowEmojiPicker(!showEmojiPicker)}
          variant="outline"
          size="sm"
          className="px-3 hover:scale-105 transition-transform bg-transparent"
        >
          <Smile className="w-4 h-4" />
        </Button>
        <Button
          onClick={handleAttachment}
          variant="outline"
          size="sm"
          className="px-3 hover:scale-105 transition-transform bg-transparent"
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
  )
}
