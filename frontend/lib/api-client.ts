import { toast } from "@/hooks/use-toast"

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

interface ApiResponse<T> {
  data?: T
  error?: string
}

class ApiClient {
  private baseUrl: string
  private token: string | null = null

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
    // Load token from localStorage on initialization
    if (typeof window !== "undefined") {
      this.token = localStorage.getItem("auth_token")
    }
  }

  setToken(token: string) {
    this.token = token
    if (typeof window !== "undefined") {
      localStorage.setItem("auth_token", token)
    }
  }

  clearToken() {
    this.token = null
    if (typeof window !== "undefined") {
      localStorage.removeItem("auth_token")
    }
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      ...options.headers,
    }

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.detail || `HTTP ${response.status}`)
      }

      const data = await response.json()
      return { data }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error"
      toast({
        title: "API Error",
        description: errorMessage,
        variant: "destructive",
      })
      return { error: errorMessage }
    }
  }

  async login(nickname: string, ageGroup: string): Promise<ApiResponse<{ access_token: string; user: any }>> {
    return this.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ nickname, age_group: ageGroup }),
    })
  }

  async register(nickname: string, ageGroup: string): Promise<ApiResponse<{ access_token: string; user: any }>> {
    return this.request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ nickname, age_group: ageGroup }),
    })
  }

  async validateNickname(nickname: string): Promise<ApiResponse<{ available: boolean }>> {
    return this.request(`/api/auth/validate-nickname?nickname=${encodeURIComponent(nickname)}`)
  }

  async logout(): Promise<ApiResponse<any>> {
    return this.request("/api/auth/logout", {
      method: "POST",
    })
  }

  async getCurrentUser(): Promise<ApiResponse<any>> {
    return this.request("/api/auth/me")
  }

  async updateUser(updates: { status?: string }): Promise<ApiResponse<any>> {
    return this.request("/api/users/me", {
      method: "PUT",
      body: JSON.stringify(updates),
    })
  }

  async getUsers(skip = 0, limit = 100, statusFilter?: string): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({ skip: skip.toString(), limit: limit.toString() })
    if (statusFilter) params.append("status_filter", statusFilter)
    return this.request(`/api/users/?${params}`)
  }

  async getUserById(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/${userId}`)
  }

  async getUserByNickname(nickname: string): Promise<ApiResponse<any>> {
    return this.request(`/api/users/nickname/${encodeURIComponent(nickname)}`)
  }

  async getOnlineUsers(): Promise<ApiResponse<any[]>> {
    return this.request("/api/users/online")
  }

  async searchUsers(query: string): Promise<ApiResponse<any[]>> {
    return this.request(`/api/users/search?q=${encodeURIComponent(query)}`)
  }

  async getUserStats(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/${userId}/stats`)
  }

  async getUserRelationship(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/${userId}/relationship`)
  }

  async getFriends(): Promise<ApiResponse<any[]>> {
    return this.request("/api/users/me/friends")
  }

  async sendFriendRequest(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/friend/${userId}`, {
      method: "POST",
    })
  }

  async acceptFriendRequest(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/friend/${userId}/accept`, {
      method: "POST",
    })
  }

  async blockUser(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/block/${userId}`, {
      method: "POST",
    })
  }

  async unblockUser(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/block/${userId}`, {
      method: "DELETE",
    })
  }

  async getBlockedUsers(): Promise<ApiResponse<any[]>> {
    return this.request("/api/users/me/blocked")
  }

  async muteUser(userId: number, durationHours?: number): Promise<ApiResponse<any>> {
    const params = durationHours ? `?duration_hours=${durationHours}` : ""
    return this.request(`/api/users/mute/${userId}${params}`, {
      method: "POST",
    })
  }

  async unmuteUser(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/users/mute/${userId}`, {
      method: "DELETE",
    })
  }

  async getMutedUsers(): Promise<ApiResponse<any[]>> {
    return this.request("/api/users/me/muted")
  }

  async getRooms(skip = 0, limit = 100): Promise<ApiResponse<any[]>> {
    return this.request(`/api/rooms/?skip=${skip}&limit=${limit}`)
  }

  async createRoom(name: string, description?: string, isPrivate = false): Promise<ApiResponse<any>> {
    return this.request("/api/rooms/", {
      method: "POST",
      body: JSON.stringify({ name, description, is_private: isPrivate }),
    })
  }

  async getRoom(roomId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/rooms/${roomId}`)
  }

  async getRoomByName(roomName: string): Promise<ApiResponse<any>> {
    return this.request(`/api/rooms/name/${encodeURIComponent(roomName)}`)
  }

  async deleteRoom(roomId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/rooms/${roomId}`, {
      method: "DELETE",
    })
  }

  async getRoomMessages(roomId: number, skip = 0, limit = 50): Promise<ApiResponse<any[]>> {
    return this.request(`/api/messages/room/${roomId}?skip=${skip}&limit=${limit}`)
  }

  async createMessage(content: string, roomId: number, replyToId?: number): Promise<ApiResponse<any>> {
    return this.request("/api/messages/", {
      method: "POST",
      body: JSON.stringify({ content, room_id: roomId, reply_to_id: replyToId }),
    })
  }

  async updateMessage(messageId: number, content: string): Promise<ApiResponse<any>> {
    return this.request(`/api/messages/${messageId}`, {
      method: "PUT",
      body: JSON.stringify({ content }),
    })
  }

  async deleteMessage(messageId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/messages/${messageId}`, {
      method: "DELETE",
    })
  }

  async searchMessages(query: string, roomId?: number, limit = 50): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({ query, limit: limit.toString() })
    if (roomId) params.append("room_id", roomId.toString())
    return this.request(`/api/messages/search?${params}`)
  }

  async getCommandLogs(skip = 0, limit = 50, commandFilter?: string): Promise<ApiResponse<any[]>> {
    const params = new URLSearchParams({ skip: skip.toString(), limit: limit.toString() })
    if (commandFilter) params.append("command_filter", commandFilter)
    return this.request(`/api/commands/logs?${params}`)
  }

  async clearCommandLogs(): Promise<ApiResponse<any>> {
    return this.request("/api/commands/logs", {
      method: "DELETE",
    })
  }

  async getCommandStats(): Promise<ApiResponse<any>> {
    return this.request("/api/commands/stats")
  }

  async getAvailableCommands(): Promise<ApiResponse<any>> {
    return this.request("/api/commands/available")
  }

  async getSystemStats(): Promise<ApiResponse<any>> {
    return this.request("/api/admin/stats")
  }

  async getAllUsersAdmin(skip = 0, limit = 100, includeInactive = false): Promise<ApiResponse<any[]>> {
    return this.request(`/api/admin/users?skip=${skip}&limit=${limit}&include_inactive=${includeInactive}`)
  }

  async deactivateUser(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/admin/users/${userId}/deactivate`, {
      method: "POST",
    })
  }

  async activateUser(userId: number): Promise<ApiResponse<any>> {
    return this.request(`/api/admin/users/${userId}/activate`, {
      method: "POST",
    })
  }

  async cleanupSystem(): Promise<ApiResponse<any>> {
    return this.request("/api/admin/cleanup")
  }
}

export const apiClient = new ApiClient(API_BASE_URL)
export default apiClient
