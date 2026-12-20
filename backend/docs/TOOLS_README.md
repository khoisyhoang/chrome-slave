# Browser Tools for LangChain

This file contains 10 LangChain tools for browser automation via Chrome extension.

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Import the tools in your code:
```python
from browser_tools import browser_tools, set_extension_socket, handle_tool_response
```

3. Connect to the browser extension via WebSocket and set the socket:
```python
from fastapi import WebSocket

@app.websocket("/extension")
async def extension(ws: WebSocket):
    await ws.accept()
    set_extension_socket(ws)  # Connect tools to the extension
    
    while True:
        data = await ws.receive_json()
        handle_tool_response(data)  # Handle tool responses
```

## Available Tools

### 1. get_active_tab
Get information about the currently active browser tab.

```python
result = await get_active_tab.ainvoke({})
# Returns: {"id": 123, "url": "https://...", "title": "...", "favIconUrl": "..."}
```

### 2. capture_screenshot
Capture a screenshot of the visible tab area.

```python
result = await capture_screenshot.ainvoke({})
# Returns: {"dataUrl": "data:image/png;base64,..."}
```

### 3. navigate_to
Navigate to a specific URL.

```python
result = await navigate_to.ainvoke({"url": "https://www.google.com"})
# Returns: {"id": 123, "url": "https://www.google.com"}
```

### 4. go_back
Navigate back in browser history.

```python
result = await go_back.ainvoke({})
# Returns: {}
```

### 5. go_forward
Navigate forward in browser history.

```python
result = await go_forward.ainvoke({})
# Returns: {}
```

### 6. reload_tab
Reload/refresh the current tab.

```python
result = await reload_tab.ainvoke({})
# Returns: {}
```

### 7. snapshot
Get a DOM snapshot of the current page with all interactive elements.

```python
result = await snapshot.ainvoke({})
# Returns: { DOM structure with all elements, text, and metadata }
```

### 8. click
Click on an element using a CSS selector.

```python
result = await click.ainvoke({"selector": "#login-button"})
result = await click.ainvoke({"selector": ".submit-btn"})
result = await click.ainvoke({"selector": "button[type='submit']"})
# Returns: {}
```

### 9. type_text
Type text into an input field.

```python
result = await type_text.ainvoke({
    "selector": "#username",
    "text": "john_doe"
})
result = await type_text.ainvoke({
    "selector": "input[name='email']",
    "text": "user@example.com"
})
# Returns: {}
```

### 10. scroll
Scroll the page up or down.

```python
result = await scroll.ainvoke({"direction": "down"})
result = await scroll.ainvoke({"direction": "up", "amount": 500})
# Returns: {}
```

## Using with LangChain Agents

### Basic Agent Setup

```python
from langchain_openai import ChatOpenAI
from langchain.agents import AgentExecutor, create_react_agent
from langchain.prompts import PromptTemplate
from browser_tools import browser_tools

# Create LLM
llm = ChatOpenAI(model="gpt-4", temperature=0)

# Create prompt
prompt = PromptTemplate.from_template("""
You are a browser automation assistant.

Available tools: {tools}
Tool names: {tool_names}

Question: {input}
Thought: {agent_scratchpad}
""")

# Create agent
agent = create_react_agent(llm=llm, tools=browser_tools, prompt=prompt)
agent_executor = AgentExecutor(agent=agent, tools=browser_tools, verbose=True)

# Use the agent
result = await agent_executor.ainvoke({
    "input": "Navigate to google.com and search for LangChain"
})
```

### Example Tasks

```python
# Navigate and take screenshot
result = await agent_executor.ainvoke({
    "input": "Go to example.com and take a screenshot"
})

# Fill a form
result = await agent_executor.ainvoke({
    "input": "Navigate to the login page, enter username 'test' and password '12345'"
})

# Extract information
result = await agent_executor.ainvoke({
    "input": "Go to the product page and take a snapshot to see all available products"
})
```

## Tool List Export

All tools are exported in a list for easy access:

```python
from browser_tools import browser_tools, TOOL_NAMES

# browser_tools = [get_active_tab, capture_screenshot, navigate_to, ...]
# TOOL_NAMES = ["get_active_tab", "capture_screenshot", "navigate_to", ...]
```

## Error Handling

All tools include proper error handling:

- Raises exception if browser extension is not connected
- 30-second timeout for tool execution
- Descriptive error messages from the browser

```python
try:
    result = await click.ainvoke({"selector": "#invalid"})
except Exception as e:
    print(f"Tool failed: {e}")
```

## Architecture

```
Your Python Code
      ↓
LangChain Tools (browser_tools.py)
      ↓
WebSocket Communication
      ↓
Browser Extension (background.js)
      ↓
Browser Actions
```

## Notes

- All tools are async and must be awaited
- The extension must be connected before using tools
- Tools timeout after 30 seconds
- Use `.ainvoke()` method for async execution
- The tools automatically handle request/response matching
