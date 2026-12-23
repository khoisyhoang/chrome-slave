import uuid

from fastapi import WebSocket
from langchain_core.messages import ToolMessage as LangChainToolMessage
from langchain_core.runnables.schema import StreamEvent
from rich import print


async def handle_message_receive(ws: WebSocket, event: StreamEvent):
    message = event["data"].get("output")
    print("eventmessage:", event)

    if message is not None and len(message.content) > 0:
        await ws.send_json({
            "type": "MESSAGE",
            "id": str(uuid.uuid4()),
            "role": "assistant",
            "content": message.content,
        })


async def handle_tool_start(ws: WebSocket, event: StreamEvent):
    print("event tool start:", event)

    await ws.send_json({
        "type": "TOOL_START",
        "id": str(event["run_id"]),
        "name": event["name"],
        "status": "running",
    })


async def handle_tool_end(ws: WebSocket, event: StreamEvent):
    tool_message = LangChainToolMessage.model_validate(
        event["data"].get("output")
    )
    await ws.send_json({
        "type": "TOOL_END",
        "id": str(event["run_id"]),
        "tool_call_id": tool_message.tool_call_id,
        "name": event["name"],
        "status": "complete",
        "content": tool_message.content,
    })
