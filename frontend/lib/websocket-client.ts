import { toast } from "@/hooks/use-toast"

export interface WebSocketMessage {
  type: "message" | "user_joined" | "user_left" | "room_created" | "direct_message" | "command_response"
  data: any
}

class WebSocketClient {
  private ws: WebSocket | null = null
  private url: string
  private token: string | null = null
  private reconnectAttempts = 0
  private maxReconnectAttempts = 5
  private reconnectDelay = 1000
  private messageHandlers: ((message: WebSocketMessage) => void)[] = []

  constructor(url: string) {
    this.url = url
  }

  setToken(token: string) {
    this.token = token
  }

  connect() {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return
    }

    const wsUrl = this.token ? `${this.url}?token=${this.token}` : this.url

    this.ws = new WebSocket(wsUrl)

    this.ws.onopen = () => {
      console.log("[v0] WebSocket connected")
      this.reconnectAttempts = 0
      toast({
        title: "Connected",
        description: "Connected to chat server",
      })
    }

    this.ws.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data)
        this.messageHandlers.forEach((handler) => handler(message))
      } catch (error) {
        console.error("[v0] Failed to parse WebSocket message:", error)
      }
    }

    this.ws.onclose = () => {
      console.log("[v0] WebSocket disconnected")
      this.attemptReconnect()
    }

    this.ws.onerror = (error) => {
      console.error("[v0] WebSocket error:", error)
      toast({
        title: "Connection Error",
        description: "Failed to connect to chat server",
        variant: "destructive",
      })
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++
      setTimeout(() => {
        console.log(`[v0] Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
        this.connect()
      }, this.reconnectDelay * this.reconnectAttempts)
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close()
      this.ws = null
    }
  }

  sendMessage(message: any) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message))
    } else {
      toast({
        title: "Connection Error",
        description: "Not connected to chat server",
        variant: "destructive",
      })
    }
  }

  onMessage(handler: (message: WebSocketMessage) => void) {
    this.messageHandlers.push(handler)
    return () => {
      const index = this.messageHandlers.indexOf(handler)
      if (index > -1) {
        this.messageHandlers.splice(index, 1)
      }
    }
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN
  }
}

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:8000/ws"
export const wsClient = new WebSocketClient(WS_URL)
export default wsClient
