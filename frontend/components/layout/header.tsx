"use client"

import { MessageCircle, ChevronDown, LogOut } from "lucide-react"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import { UserAvatar } from "@/components/ui/avatar"
import { useState } from "react"
import { useAuth } from "@/lib/auth-context"

interface HeaderProps {
  currentUser?: { nickname: string; age: string; status?: string } | null
}

export function Header({ currentUser }: HeaderProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const { logout } = useAuth()

  const handleLogout = () => {
    logout()
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex justify-between items-center h-14">
        <div className="flex items-center space-x-2 pl-4 pt-1">
          <MessageCircle className="h-6 w-6" />
          <span className="font-semibold">ChatRoom</span>
        </div>

        <div className="flex items-center pr-4">
          {currentUser ? (
            <div className="relative">
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center space-x-2 p-2 rounded-lg hover:bg-muted transition-colors"
              >
                <UserAvatar nickname={currentUser.nickname} size="sm" status={currentUser.status || "online"} />
                <span className="text-sm font-medium">{currentUser.nickname}</span>
                <ChevronDown className="h-4 w-4" />
              </button>

              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-background border rounded-lg shadow-lg py-2">
                  <div className="px-3 py-2 border-b">
                    <p className="text-sm font-medium">{currentUser.nickname}</p>
                    <p className="text-xs text-muted-foreground">Age: {currentUser.age}</p>
                    <p className="text-xs text-muted-foreground capitalize">Status: {currentUser.status || "online"}</p>
                  </div>
                  <div className="px-3 py-2 border-b">
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Theme</span>
                      <ThemeToggle />
                    </div>
                  </div>
                  <div className="px-3 py-2">
                    <button
                      onClick={handleLogout}
                      className="flex items-center space-x-2 w-full text-left text-sm text-destructive hover:bg-destructive/10 rounded px-2 py-1 transition-colors"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <ThemeToggle />
          )}
        </div>
      </div>

      {isDropdownOpen && <div className="fixed inset-0 z-40" onClick={() => setIsDropdownOpen(false)} />}
    </header>
  )
}
