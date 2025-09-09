"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { AgeSelector } from "./age-selector"
import { useAuth } from "@/lib/auth-context"
import { apiClient } from "@/lib/api-client"
import { toast } from "@/hooks/use-toast"

export function NicknameForm() {
  const [nickname, setNickname] = useState("")
  const [selectedAge, setSelectedAge] = useState<string>("")
  const [isChecking, setIsChecking] = useState(false)
  const [isVerified, setIsVerified] = useState(false)
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [nicknameAvailable, setNicknameAvailable] = useState<boolean | null>(null)
  const router = useRouter()
  const { login } = useAuth()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (nickname.length < 3 || !selectedAge || !nicknameAvailable) {
      return
    }

    setIsLoggingIn(true)
    try {
      const success = await login(nickname, selectedAge)
      if (success) {
        toast({
          title: "Welcome!",
          description: `Logged in as ${nickname}`,
        })
        router.push("/chat")
      } else {
        toast({
          title: "Login Failed",
          description: "Please try again",
          variant: "destructive",
        })
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to login",
        variant: "destructive",
      })
    } finally {
      setIsLoggingIn(false)
    }
  }

  const handleNicknameChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setNickname(value)
    setIsVerified(false)
    setNicknameAvailable(null)

    if (value.length >= 3) {
      setIsChecking(true)

      try {
        const response = await apiClient.validateNickname(value)
        if (response.data) {
          const available = response.data.available
          setNicknameAvailable(available)

          setTimeout(() => {
            setIsChecking(false)
            if (available) {
              setIsVerified(true)
              setTimeout(() => {
                setIsVerified(false)
              }, 1500)
            }
          }, 1000)
        } else {
          setIsChecking(false)
        }
      } catch (error) {
        setIsChecking(false)
        toast({
          title: "Validation Error",
          description: "Could not validate nickname",
          variant: "destructive",
        })
      }
    } else {
      setIsChecking(false)
    }
  }

  const isFormValid = nickname.length >= 3 && selectedAge && nicknameAvailable === true

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-2">
        <div className="relative">
          <Input
            id="nickname"
            type="text"
            placeholder="Enter nickname"
            value={nickname}
            onChange={handleNicknameChange}
            className="rounded-full text-center placeholder:text-muted-foreground"
            maxLength={20}
            disabled={isLoggingIn}
          />
          {isChecking && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center space-x-1">
              <span className="text-xs text-muted-foreground">checking</span>
              <div className="flex space-x-1">
                <div
                  className="w-1 h-1 bg-muted-foreground rounded-full animate-pulse"
                  style={{ animationDelay: "0ms" }}
                ></div>
                <div
                  className="w-1 h-1 bg-muted-foreground rounded-full animate-pulse"
                  style={{ animationDelay: "200ms" }}
                ></div>
                <div
                  className="w-1 h-1 bg-muted-foreground rounded-full animate-pulse"
                  style={{ animationDelay: "400ms" }}
                ></div>
              </div>
            </div>
          )}
          {isVerified && nicknameAvailable && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center space-x-1">
              <span className="text-xs text-green-500">verified</span>
              <div className="w-2 h-2 bg-green-500 rounded-full"></div>
            </div>
          )}
          {nicknameAvailable === false && !isChecking && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center space-x-1">
              <span className="text-xs text-red-500">taken</span>
              <div className="w-2 h-2 bg-red-500 rounded-full"></div>
            </div>
          )}
        </div>
      </div>

      <AgeSelector selectedAge={selectedAge} onAgeChange={setSelectedAge} />

      <div className="flex justify-center">
        <Button
          type="submit"
          className="px-8 py-2 rounded-full text-sm hover:scale-105 transition-transform"
          disabled={!isFormValid || isLoggingIn}
          variant={isFormValid ? "default" : "secondary"}
        >
          {isLoggingIn ? "Entering..." : "Enter"}
        </Button>
      </div>
    </form>
  )
}
