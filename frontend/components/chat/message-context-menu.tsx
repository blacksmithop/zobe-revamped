"use client"

import { useEffect } from "react"
import { Copy, Edit, Trash2 } from "lucide-react"
import { useToast } from "@/components/ui/toast"

interface MessageContextMenuProps {
  x: number
  y: number
  isVisible: boolean
  isOwnMessage: boolean
  onClose: () => void
  onCopy: () => void
  onEdit?: () => void
  onDelete?: () => void
}

export function MessageContextMenu({
  x,
  y,
  isVisible,
  isOwnMessage,
  onClose,
  onCopy,
  onEdit,
  onDelete,
}: MessageContextMenuProps) {
  const { addToast } = useToast()

  useEffect(() => {
    const handleClickOutside = () => onClose()
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }

    if (isVisible) {
      document.addEventListener("click", handleClickOutside)
      document.addEventListener("keydown", handleEscape)
    }

    return () => {
      document.removeEventListener("click", handleClickOutside)
      document.removeEventListener("keydown", handleEscape)
    }
  }, [isVisible, onClose])

  if (!isVisible) return null

  return (
    <div
      className="fixed z-50 bg-background border border-border rounded-md shadow-lg py-1 min-w-[120px]"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={() => {
          onCopy()
          addToast({
            type: "success",
            title: "Message copied",
            description: "Message copied to clipboard",
          })
          onClose()
        }}
        className="flex items-center space-x-2 w-full px-3 py-2 text-sm hover:bg-muted transition-colors"
      >
        <Copy className="w-4 h-4" />
        <span>Copy</span>
      </button>

      {isOwnMessage && onEdit && (
        <button
          onClick={() => {
            onEdit()
            onClose()
          }}
          className="flex items-center space-x-2 w-full px-3 py-2 text-sm hover:bg-muted transition-colors"
        >
          <Edit className="w-4 h-4" />
          <span>Edit</span>
        </button>
      )}

      {isOwnMessage && onDelete && (
        <button
          onClick={() => {
            onDelete()
            onClose()
          }}
          className="flex items-center space-x-2 w-full px-3 py-2 text-sm hover:bg-destructive/10 text-destructive transition-colors"
        >
          <Trash2 className="w-4 h-4" />
          <span>Delete</span>
        </button>
      )}
    </div>
  )
}
