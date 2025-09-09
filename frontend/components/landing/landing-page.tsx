"use client"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { NicknameForm } from "./nickname-form"

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center">
            <h1 className="text-3xl font-bold tracking-tight">ZobeRevamped</h1>
          </div>

          <NicknameForm />
        </div>
      </main>

      <Footer />
    </div>
  )
}
