from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from langchain_core.messages import HumanMessage
from pydantic import BaseModel
from rich import print
import uuid

from socket_manager import ws_pool
from agents import graph
from dotenv import load_dotenv
from typing import Literal
from utils.message_handlers import (
    handle_message_receive,
    handle_tool_end,
    handle_tool_start,
)

load_dotenv()

app = FastAPI()

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",  # Vite dev server
        "http://127.0.0.1:5173",  # Alternative localhost
        "chrome-extension://*",   # Chrome extension
        "http://localhost:5174",  # FastAPI server
    ],
    allow_credentials=True,
    allow_methods=["*"],  # Allow all methods (GET, POST, etc.)
    allow_headers=["*"],  # Allow all headers
)

extension_socket = None

class ExtensionRequest(BaseModel):
    requestId: str | None = None
    type: Literal["EXTENSION_READY", "TOOL_RESPONSE"]
    availableTools: list[str] | None = None
    ok: bool | None = None
    error: str | None = None
    result: dict | None = None
    
@app.websocket("/extension")
async def extension(ws: WebSocket):
    await ws.accept()
    ws_pool.set_extension_socket(ws)   
    pending_reqs = ws_pool.ext["pending"] 
    
    try:
        while True:
            
            request = await ws_pool.ext["ws"].receive_json()

            data = ExtensionRequest.model_validate(request)
            req_id = data.requestId
            
            # Extension is ready
            if data.type == "EXTENSION_READY":
                print(f"Available tools: {data.availableTools}")

            if (data.type == "TOOL_RESPONSE"):
                if req_id in pending_reqs:
                    print(f"Tool response received for requestId: {req_id}")
                    pending_reqs[req_id].set_result(data.model_dump())

    except Exception as e:
        print("Extension error:", e)
    
class ClientRequest(BaseModel):
    message: HumanMessage


@app.websocket("/chat")
async def chat(ws: WebSocket):
    await ws.accept()
    ws_pool.set_chat_socket(ws)
    # thread_id = str(uuid.uuid4())
    thread_id = "default_thread"
    
    try:
        while True:
            request = await ws.receive_json()
            data = ClientRequest.model_validate(request)

            stream = graph.astream_events(
                {"messages": [data.message]},
                config={"configurable": {"thread_id": thread_id}},
                version="v2",
            )
            
            async for event in stream:
                event_type = event["event"]

                if event_type == "on_chat_model_end":
                    await handle_message_receive(ws, event)
                    print("$$$$$", event_type, event)

                elif event_type == "on_tool_start":
                    await handle_tool_start(ws, event)
                    print("$$$$$", event_type, event)

                elif event_type == "on_tool_end":
                    await handle_tool_end(ws, event)
                    print("$$$$$", event_type, event)

            
    except Exception as e:
        print("Error in chat websocket:", e)

  