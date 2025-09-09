export interface CommandResult {
  type: "system" | "loading" | "error"
  content: string
  loading?: boolean
}

export class CommandProcessor {
  private static commands = [
    { name: "/help", description: "List all available commands" },
    { name: "/whoami [user]", description: "Show information about yourself or another user" },
    { name: "/time", description: "Show current time" },
    { name: "/ping", description: "Show current ping" },
  ]

  static async processCommand(command: string, currentUser: string, users: any[]): Promise<CommandResult> {
    const [cmd, ...args] = command.trim().split(" ")

    switch (cmd.toLowerCase()) {
      case "/help":
        return {
          type: "system",
          content: `Available commands:\n${this.commands.map((c) => `${c.name} - ${c.description}`).join("\n")}`,
        }

      case "/whoami":
        const rawTargetUser = args[0] || currentUser
        const targetUser = rawTargetUser.startsWith("@") ? rawTargetUser.slice(1) : rawTargetUser
        const user = users.find((u) => u.nickname.toLowerCase() === targetUser.toLowerCase())
        if (!user) {
          return {
            type: "error",
            content: `User "${targetUser}" not found`,
          }
        }
        return {
          type: "system",
          content: `User: ${user.nickname}\nAge Group: ${user.age}\nStatus: ${user.isOnline ? "Online" : "Offline"}`,
        }

      case "/time":
        return {
          type: "system",
          content: `Current time: ${new Date().toLocaleString()}`,
        }

      case "/ping":
        // Simulate ping calculation
        const startTime = Date.now()
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 100 + 50))
        const ping = Date.now() - startTime
        return {
          type: "system",
          content: `Ping: ${ping}ms`,
        }

      default:
        return {
          type: "error",
          content: `Unknown command: ${cmd}. Type /help for available commands.`,
        }
    }
  }

  static isCommand(message: string): boolean {
    return message.trim().startsWith("/")
  }

  static getCommandSuggestions(input: string): string[] {
    const partial = input.toLowerCase()
    return this.commands.map((c) => c.name).filter((name) => name.toLowerCase().startsWith(partial))
  }
}
