# ZobeRevamped Chat API

A minimal but scalable FastAPI-based chat application with JWT authentication, WebSocket support, and comprehensive command system.

## Features

- **JWT Authentication**: Secure token-based authentication with unique nicknames
- **WebSocket Chat**: Real-time messaging with room support
- **Command System**: Rich set of chat commands (/help, /whoami, /ping, etc.)
- **User Management**: Friends, blocking, muting, and user relationships
- **Room Management**: Create and manage chat rooms with moderation
- **Message Logging**: Complete message history and command usage tracking
- **Admin Panel**: System statistics and user management
- **SQLite Database**: Lightweight database with SQLModel ORM

## Quick Start

1. **Install Dependencies**:
   \`\`\`bash
   pip install -r requirements.txt
   \`\`\`

2. **Run the Server**:
   \`\`\`bash
   python -m api.main
   \`\`\`
   Or with uvicorn:
   \`\`\`bash
   uvicorn api.main:app --reload --host 0.0.0.0 --port 8000
   \`\`\`

3. **Access the API**:
   - API Documentation: http://localhost:8000/docs
   - WebSocket Endpoint: ws://localhost:8000/ws/{jwt_token}

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/validate-nickname` - Check nickname availability
- `GET /api/auth/me` - Get current user info
- `POST /api/auth/logout` - Logout user

### Users
- `GET /api/users/` - List users
- `GET /api/users/{user_id}` - Get user by ID
- `GET /api/users/nickname/{nickname}` - Get user by nickname
- `PUT /api/users/me` - Update current user
- `GET /api/users/me/friends` - Get friends list
- `POST /api/users/friend/{user_id}` - Send friend request
- `POST /api/users/friend/{user_id}/accept` - Accept friend request
- `POST /api/users/block/{user_id}` - Block user
- `DELETE /api/users/block/{user_id}` - Unblock user
- `POST /api/users/mute/{user_id}` - Mute user
- `DELETE /api/users/mute/{user_id}` - Unmute user

### Rooms
- `GET /api/rooms/` - List rooms
- `GET /api/rooms/{room_id}` - Get room by ID
- `GET /api/rooms/name/{room_name}` - Get room by name
- `POST /api/rooms/` - Create room
- `DELETE /api/rooms/{room_id}` - Delete room

### Messages
- `GET /api/messages/room/{room_id}` - Get room messages
- `POST /api/messages/` - Send message
- `PUT /api/messages/{message_id}` - Edit message
- `DELETE /api/messages/{message_id}` - Delete message
- `GET /api/messages/search` - Search messages

### Commands
- `GET /api/commands/logs` - Get command usage logs
- `GET /api/commands/stats` - Get command statistics
- `GET /api/commands/available` - List available commands
- `DELETE /api/commands/logs` - Clear command logs

### Admin (First user is admin)
- `GET /api/admin/stats` - System statistics
- `GET /api/admin/users` - All users (admin)
- `POST /api/admin/users/{user_id}/deactivate` - Deactivate user
- `POST /api/admin/users/{user_id}/activate` - Activate user
- `GET /api/admin/cleanup` - Clean up expired data

## Chat Commands

- `/help` - Show available commands
- `/whoami [user]` - Show user information
- `/time` - Show current server time
- `/ping` - Check connection latency
- `/users` - List online users
- `/rooms` - List available rooms
- `/stats` - Show personal statistics
- `/clear` - Clear chat history (client-side)
- `/me <action>` - Perform an action
- `/roll [sides]` - Roll a dice
- `/flip` - Flip a coin

## WebSocket Message Types

### Client to Server:
\`\`\`json
{
  "type": "message|join_room|leave_room|typing|command|direct_message",
  "content": "message content",
  "room_id": 1,
  "target_user": "username"
}
\`\`\`

### Server to Client:
\`\`\`json
{
  "type": "message|system_message|user_status|command_response|error",
  "content": "message content",
  "sender_id": 1,
  "sender_nickname": "username",
  "room_id": 1,
  "timestamp": "2024-01-01T00:00:00"
}
\`\`\`

## Database Schema

- **Users**: User accounts with nicknames, age groups, and status
- **Rooms**: Chat rooms with creators and descriptions
- **Messages**: Chat messages with types and relationships
- **Friendships**: Friend relationships between users
- **UserBlocks**: Blocked user relationships
- **UserMutes**: Muted user relationships with expiration
- **CommandLogs**: Command usage tracking and statistics

## Configuration

Environment variables (optional):
- `DATABASE_URL` - SQLite database path (default: sqlite:///./chat.db)
- `SECRET_KEY` - JWT secret key
- `ACCESS_TOKEN_EXPIRE_MINUTES` - Token expiration time (default: 30)

## Development

The API is built with:
- **FastAPI** - Modern Python web framework
- **SQLModel** - SQL database ORM with Pydantic integration
- **WebSockets** - Real-time communication
- **JWT** - Secure authentication
- **SQLite** - Lightweight database

For production deployment, consider:
- Using PostgreSQL instead of SQLite
- Setting up proper environment variables
- Implementing rate limiting
- Adding logging and monitoring
- Setting up HTTPS/WSS
