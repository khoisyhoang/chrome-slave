from logging import exception
import os
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from httpx import request
from pydantic import BaseModel
from rich import print
import uuid

from socket_manager import ws_pool
from langchain_openai import ChatOpenAI
from browser_tools import browser_tools
from dotenv import load_dotenv
from langchain_core.messages import (
    HumanMessage,
    AIMessage,
    SystemMessage
)
from typing import Literal, TypedDict
from typing import Annotated
from operator import add
from langgraph.graph import StateGraph
from langgraph.graph import START, END
from langchain_core.tools import tool
from langgraph.prebuilt import ToolNode,tools_condition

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
    pending_req = ws_pool.ext["pending"] 
    
    try:
        while True:
            
            request = await ws_pool.ext["ws"].receive_json()

            data = ExtensionRequest.model_validate(request)
            req_id = data.requestId
            
            # Extension is ready
            if data.type == "EXTENSION_READY":
                print(f"Available tools: {data.availableTools}")

            if (data.type == "TOOL_RESPONSE"):
                if req_id in pending_req:
                    print(f"Tool response received for requestId: {req_id}")
                    pending_req[req_id].set_result(data.model_dump())

    except Exception as e:
        print("Extension error:", e)
    
class State(TypedDict):
    messages: Annotated[list, add]

def llm_node(state: State):
    llm = ChatOpenAI(model=os.environ["OPENAI_MODEL"])
    llm_w_tools = llm.bind_tools(browser_tools)

    response = llm_w_tools.invoke(state["messages"])
    print("LLM Response:", response)
    return {
        "messages": [response]
    }
    
class Message(BaseModel):
    id: str
    role: Literal["user", "assistant", "system"]
    content: str

class ClientRequest(BaseModel):
    messages: list[Message]
    
@app.websocket("/chat")
async def chat(ws: WebSocket):
    await ws.accept()
    ws_pool.set_chat_socket(ws)

    try:
        while True:
            request = await ws.receive_json();
            data = ClientRequest.model_validate(request)
            
            agent = StateGraph(State)
            agent.add_node("chatbot", llm_node)
            agent.add_node("tools", ToolNode(browser_tools))
        
            agent.add_edge(START, "chatbot")
            agent.add_conditional_edges(
                "chatbot",
                tools_condition,
                {
                    "tools": "tools",
                    END: END
                }
            )
            agent.add_edge("tools", "chatbot")
            graph = agent.compile()
            input = {
                "messages": [i.model_dump() for i in data.messages]
            }
            
            stream = graph.astream_events({"messages": [i.model_dump() for i in data.messages]}, version="v2")
            
            async for event in stream:
                event_type = event["event"]

                if event_type == "on_chat_model_end":
                    message = event["data"].get("output")
                    if message is not None and len(message.content) > 0:
                        await ws.send_json({
                            "type": "MESSAGE",
                            "id": str(uuid.uuid4()),
                            "role": "assistant",
                            "content": message.content,
                        })
                if event_type == "on_tool_start":
                    print({
                        "type": "TOOL_START",
                        "id": str(event["run_id"]),
                        "name": event["name"],
                    })
                    await ws.send_json({
                        "type": "TOOL_START",
                        "id": str(event["run_id"]),
                        "name": event["name"],
                    })

                elif event_type == "on_tool_end":
                    print({
                        "type": "TOOL_END",
                        "id": str(event["run_id"]),
                        "name": event["name"],
                    })
                    await ws.send_json({
                        "type": "TOOL_END",
                        "id": str(event["run_id"]),
                        "name": event["name"],
                    })
            
    except Exception as e:
        print("Error in chat websocket:", e)

  