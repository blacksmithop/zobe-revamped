"use client"

import { useState, useEffect } from "react"
import { apiClient } from "@/lib/api-client"
import { toast } from "@/hooks/use-toast"

interface UserRelationship {
  userId: number
  nickname: string
  type: "friend" | "blocked" | "muted"
}

export function useUserManagement() {
  const [friends, setFriends] = useState<UserRelationship[]>([])
  const [blocked, setBlocked] = useState<UserRelationship[]>([])
  const [muted, setMuted] = useState<UserRelationship[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadUserRelationships()
  }, [])

  const loadUserRelationships = async () => {
    setLoading(true)
    try {
      const [friendsResponse] = await Promise.all([
        apiClient.getFriends(),
        // Add blocked and muted when backend supports it
      ])

      if (friendsResponse.data) {
        setFriends(
          friendsResponse.data.map((friend: any) => ({
            userId: friend.id,
            nickname: friend.nickname,
            type: "friend" as const,
          })),
        )
      }
    } catch (error) {
      console.error("Failed to load user relationships:", error)
    } finally {
      setLoading(false)
    }
  }

  const addFriend = async (userId: number, nickname: string) => {
    try {
      const response = await apiClient.addFriend(userId)
      if (response.data) {
        setFriends((prev) => [...prev, { userId, nickname, type: "friend" }])
        toast({
          title: "Friend Added",
          description: `${nickname} has been added to your friends`,
        })
        return true
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to add friend",
        variant: "destructive",
      })
    }
    return false
  }

  const blockUser = async (userId: number, nickname: string) => {
    try {
      const response = await apiClient.blockUser(userId)
      if (response.data) {
        setBlocked((prev) => [...prev, { userId, nickname, type: "blocked" }])
        // Remove from friends if they were a friend
        setFriends((prev) => prev.filter((f) => f.userId !== userId))
        toast({
          title: "User Blocked",
          description: `${nickname} has been blocked`,
        })
        return true
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to block user",
        variant: "destructive",
      })
    }
    return false
  }

  const unblockUser = async (userId: number, nickname: string) => {
    try {
      const response = await apiClient.unblockUser(userId)
      if (response.data) {
        setBlocked((prev) => prev.filter((b) => b.userId !== userId))
        toast({
          title: "User Unblocked",
          description: `${nickname} has been unblocked`,
        })
        return true
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to unblock user",
        variant: "destructive",
      })
    }
    return false
  }

  const muteUser = (userId: number, nickname: string) => {
    setMuted((prev) => [...prev, { userId, nickname, type: "muted" }])
    toast({
      title: "User Muted",
      description: `${nickname} has been muted`,
    })
  }

  const unmuteUser = (userId: number, nickname: string) => {
    setMuted((prev) => prev.filter((m) => m.userId !== userId))
    toast({
      title: "User Unmuted",
      description: `${nickname} has been unmuted`,
    })
  }

  const isFriend = (userId: number) => friends.some((f) => f.userId === userId)
  const isBlocked = (userId: number) => blocked.some((b) => b.userId === userId)
  const isMuted = (userId: number) => muted.some((m) => m.userId === userId)

  return {
    friends,
    blocked,
    muted,
    loading,
    addFriend,
    blockUser,
    unblockUser,
    muteUser,
    unmuteUser,
    isFriend,
    isBlocked,
    isMuted,
    refresh: loadUserRelationships,
  }
}
