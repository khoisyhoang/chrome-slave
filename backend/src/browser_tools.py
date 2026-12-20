"""
LangChain tools for browser automation via Chrome extension
"""
from langchain.tools import tool
from typing import Optional
import asyncio
import uuid
from socket_manager import ws_pool

async def run_browser_tool(tool_name: str, args: dict | None = None) -> dict:
    """Execute a browser tool and wait for the response"""
    extension_ws = ws_pool.ext["ws"]
    print(ws_pool.ext)
    if not extension_ws:
        raise Exception("Browser extension not connected")
    
    request_id = str(uuid.uuid4())
    future = asyncio.get_event_loop().create_future()
    print("setting up future for requestId:", request_id)
    ws_pool.ext["pending"][request_id] = future
    
    print("prepare to send tool request:", tool_name, "with args:", args, "and requestId:", request_id);
    
    # error here
    await extension_ws.send_json({
        "type": "RUN_TOOL",
        "tool": tool_name,
        "args": args or {},
        "requestId": request_id
    })
    
    print(f"Sent tool request: {tool_name} with requestId: {request_id}")
    data = await future;
    print("Received tool response:", data)
    print("meow?")
    if data.get("ok"):
        print(f"Tool success [{request_id}]:")
        return data.get("result", {})
    else:
        print(f"Unexpected response type: {data.get('type')}")
        return {"error": "Unexpected response type"}
    # try:
    #     response = await asyncio.wait_for(future, timeout=30.0)
    #     if not response.get("ok"):
    #         raise Exception(response.get("error", "Tool execution failed"))
    #     return response.get("result", {})
    # finally:
    #     pending_requests.pop(request_id, None)


# ============================================================================
# LangChain Browser Tools
# ============================================================================

@tool
async def get_active_tab() -> dict:
    """Get information about the currently active browser tab including URL, title, and ID.
    
    Returns:
        dict: Contains id, url, title, and favIconUrl of the active tab
    """
    return await run_browser_tool("getActiveTab")


@tool
async def capture_screenshot() -> dict:
    """Capture a screenshot of the current visible browser tab.
    
    Returns:
        dict: Contains dataUrl with the base64 encoded PNG image
    """
    return await run_browser_tool("captureScreenshot")


@tool
async def navigate_to(url: str) -> dict:
    """Navigate the active browser tab to a specific URL.
    
    Args:
        url: The URL to navigate to (must include protocol like https://)
        
    Returns:
        dict: Contains id and url of the updated tab
    """
    return await run_browser_tool("navigateTo", {"url": url})


@tool
async def go_back() -> dict:
    """Navigate back in the browser history.
    
    Returns:
        dict: Empty dict on success
    """
    return await run_browser_tool("goBack")


@tool
async def go_forward() -> dict:
    """Navigate forward in the browser history.
    
    Returns:
        dict: Empty dict on success
    """
    return await run_browser_tool("goForward")


@tool
async def reload_tab() -> dict:
    """Reload/refresh the current browser tab.
    
    Returns:
        dict: Empty dict on success
    """
    return await run_browser_tool("reloadTab")


@tool
async def snapshot() -> dict:
    """Get a snapshot of the current page DOM including all interactive elements, text content, and structure.
    This is useful for understanding what elements are available on the page before interacting with them.
    
    Returns:
        dict: Contains the DOM structure with all interactive elements, text, and metadata
    """
    return await run_browser_tool("snapshot")


@tool
async def click(ref: int) -> dict:
    """Click on an element in the browser using its snapshot reference ID.
    
    Args:
        ref: Reference ID of the element to click from the page snapshot
            
        Returns:
            dict: Empty dict on success
            
        Examples:
            - click(1)
        """
    return await run_browser_tool("click", {"ref": ref})


@tool
async def type_text(ref: int, text: str) -> dict:
    """Type text into an input field or textarea element.
    
    Args:
        ref: The reference ID of the input element
        text: The text to type into the element
        
    Returns:
        dict: Empty dict on success
        
    Examples:
        - type_text("#username", "john_doe")
        - type_text("input[name='email']", "user@example.com")
    """
    return await run_browser_tool("type", {"ref": ref, "text": text})


@tool
async def scroll(direction: str = "down", amount: Optional[int] = None) -> dict:
    """Scroll the page in a specified direction.
    
    Args:
        direction: Direction to scroll, either 'up' or 'down' (default: 'down')
        amount: Optional pixel amount to scroll. If not provided, scrolls by viewport height
        
    Returns:
        dict: Empty dict on success
        
    Examples:
        - scroll("down")
        - scroll("up", 500)
    """
    args: dict[str, str | int] = {"direction": direction}
    if amount is not None:
        args["amount"] = amount
    return await run_browser_tool("scroll", args)

# ============================================================================
# Tool List Export
# ============================================================================

browser_tools = [
    get_active_tab,
    # capture_screenshot,
    navigate_to,
    go_back,
    go_forward,
    reload_tab,
    snapshot,
    click,
    type_text,
    scroll,
]

# Tool names for easy reference
TOOL_NAMES = [
    "get_active_tab",
    "capture_screenshot", 
    "navigate_to",
    "go_back",
    "go_forward",
    "reload_tab",
    "snapshot",
    "click",
    "type_text",
    "scroll",
]
