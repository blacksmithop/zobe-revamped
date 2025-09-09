"use client"

import { Loader2 } from "lucide-react"

interface CommandCardProps {
  type: "system" | "loading" | "error"
  content: string
  loading?: boolean
}

export function CommandCard({ type, content, loading }: CommandCardProps) {
  const getCardStyles = () => {
    switch (type) {
      case "system":
        return "bg-blue-500/10 border-blue-500/20 text-blue-400"
      case "error":
        return "bg-red-500/10 border-red-500/20 text-red-400"
      case "loading":
        return "bg-yellow-500/10 border-yellow-500/20 text-yellow-400"
      default:
        return "bg-muted border-border text-foreground"
    }
  }

  return (
    <div className={`border rounded-lg p-3 my-2 ${getCardStyles()}`}>
      <div className="flex items-start gap-2">
        {loading && <Loader2 className="w-4 h-4 animate-spin mt-0.5 flex-shrink-0" />}
        <div className="flex-1">
          <div className="text-xs font-medium mb-1 opacity-80">
            {type === "system" ? "System" : type === "error" ? "Error" : "Loading"}
          </div>
          <pre className="text-sm whitespace-pre-wrap font-mono">{content}</pre>
        </div>
      </div>
    </div>
  )
}
