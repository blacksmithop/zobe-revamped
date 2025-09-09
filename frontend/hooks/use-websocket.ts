"use client"

import { useEffect, useRef, useState } from "react"
import { wsClient, type WebSocketMessage } from "@/lib/websocket-client"
import { useAuth } from "@/lib/auth-context"

export function useWebSocket() {
  const { isAuthenticated } = useAuth()
  const [isConnected, setIsConnected] = useState(false)
  const messageHandlersRef = useRef<((message: WebSocketMessage) => void)[]>([])

  useEffect(() => {
    if (isAuthenticated) {
      wsClient.connect()

      const checkConnection = () => {
        setIsConnected(wsClient.isConnected())
      }

      // Check connection status periodically
      const interval = setInterval(checkConnection, 1000)
      checkConnection()

      return () => {
        clearInterval(interval)
      }
    } else {
      wsClient.disconnect()
      setIsConnected(false)
    }
  }, [isAuthenticated])

  const sendMessage = (message: any) => {
    wsClient.sendMessage(message)
  }

  const onMessage = (handler: (message: WebSocketMessage) => void) => {
    messageHandlersRef.current.push(handler)
    const unsubscribe = wsClient.onMessage(handler)

    return () => {
      const index = messageHandlersRef.current.indexOf(handler)
      if (index > -1) {
        messageHandlersRef.current.splice(index, 1)
      }
      unsubscribe()
    }
  }

  return {
    isConnected,
    sendMessage,
    onMessage,
  }
}
