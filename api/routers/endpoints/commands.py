from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlmodel import Session, select
from datetime import datetime, timedelta

from utils import auth, database, models
from utils.services.command_service import CommandService

router = APIRouter()

@router.get("/logs")
async def get_command_logs(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, le=200),
    command_filter: str = Query(None, description="Filter by command name"),
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
) -> List[Dict[str, Any]]:
    """Get command usage logs for current user"""
    
    statement = select(models.CommandLog).where(models.CommandLog.user_id == current_user.id)
    
    if command_filter:
        statement = statement.where(models.CommandLog.command == command_filter)
    
    statement = statement.order_by(models.CommandLog.executed_at.desc()).offset(skip).limit(limit)
    logs = session.exec(statement).all()
    
    return [
        {
            "id": log.id,
            "command": log.command,
            "parameters": log.parameters,
            "room_id": log.room_id,
            "executed_at": log.executed_at,
            "success": log.success,
            "error_message": log.error_message
        }
        for log in logs
    ]

@router.get("/stats")
async def get_command_stats(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
) -> Dict[str, Any]:
    """Get command usage statistics for current user"""
    
    # Get all command logs for user
    logs = session.exec(select(models.CommandLog).where(models.CommandLog.user_id == current_user.id)).all()
    
    if not logs:
        return {
            "total_commands": 0,
            "successful_commands": 0,
            "failed_commands": 0,
            "success_rate": 0.0,
            "most_used_commands": [],
            "recent_activity": []
        }
    
    # Calculate statistics
    total_commands = len(logs)
    successful_commands = len([log for log in logs if log.success])
    failed_commands = total_commands - successful_commands
    success_rate = (successful_commands / total_commands) * 100 if total_commands > 0 else 0
    
    # Count command usage
    command_counts = {}
    for log in logs:
        command_counts[log.command] = command_counts.get(log.command, 0) + 1
    
    # Sort by usage
    most_used_commands = sorted(command_counts.items(), key=lambda x: x[1], reverse=True)[:10]
    
    # Recent activity (last 7 days)
    week_ago = datetime.utcnow() - timedelta(days=7)
    recent_logs = [log for log in logs if log.executed_at >= week_ago]
    
    return {
        "total_commands": total_commands,
        "successful_commands": successful_commands,
        "failed_commands": failed_commands,
        "success_rate": round(success_rate, 2),
        "most_used_commands": [{"command": cmd, "count": count} for cmd, count in most_used_commands],
        "recent_activity": len(recent_logs),
        "commands_this_week": len(recent_logs)
    }

@router.get("/available")
async def get_available_commands(
    current_user: models.User = Depends(auth.get_current_user)
) -> Dict[str, Any]:
    """Get list of available commands with descriptions"""
    
    commands = {
        "help": {
            "description": "Show help message with all available commands",
            "usage": "/help",
            "category": "utility"
        },
        "whoami": {
            "description": "Show information about yourself or another user",
            "usage": "/whoami [username]",
            "category": "info"
        },
        "time": {
            "description": "Show current server time",
            "usage": "/time",
            "category": "utility"
        },
        "ping": {
            "description": "Check your connection latency",
            "usage": "/ping",
            "category": "utility"
        },
        "users": {
            "description": "List online users in current room",
            "usage": "/users",
            "category": "info"
        },
        "rooms": {
            "description": "List available chat rooms",
            "usage": "/rooms",
            "category": "info"
        },
        "stats": {
            "description": "Show your personal statistics",
            "usage": "/stats",
            "category": "info"
        },
        "clear": {
            "description": "Clear your chat history (client-side only)",
            "usage": "/clear",
            "category": "utility"
        },
        "me": {
            "description": "Perform an action",
            "usage": "/me <action>",
            "category": "fun"
        },
        "roll": {
            "description": "Roll a dice",
            "usage": "/roll [sides]",
            "category": "fun"
        },
        "flip": {
            "description": "Flip a coin",
            "usage": "/flip",
            "category": "fun"
        }
    }
    
    return {
        "commands": commands,
        "categories": ["utility", "info", "fun"],
        "total_commands": len(commands)
    }

@router.delete("/logs")
async def clear_command_logs(
    session: Session = Depends(database.get_session),
    current_user: models.User = Depends(auth.get_current_user)
):
    """Clear all command logs for current user"""
    
    logs = session.exec(select(models.CommandLog).where(models.CommandLog.user_id == current_user.id)).all()
    
    count = len(logs)
    for log in logs:
        session.delete(log)
    
    session.commit()
    
    return {
        "message": f"Cleared {count} command log entries",
        "cleared_count": count
    }