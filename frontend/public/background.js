const WS_URL = 'ws://localhost:8000/extension'
let ws = null
let reconnectTimeout = null

// For opening the side panel
chrome.action.onClicked.addListener(async (tab) => {
  await chrome.sidePanel.open({ tabId: tab.id })
})

function connectWebSocket() {
  if (ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) return

  ws = new WebSocket(WS_URL)

  ws.onopen = () => {
    if (reconnectTimeout) clearTimeout(reconnectTimeout)
    sendToBackend({ type: 'EXTENSION_READY', availableTools: Object.keys(tools) })
  }

  ws.onmessage = async (event) => {
    try {
      const message = JSON.parse(event.data)
      console.log('message:', message)
      if (message.type !== 'RUN_TOOL') return

      const fn = tools[message.tool]
      if (!fn) {
        sendToBackend({ 
          type: 'TOOL_RESPONSE', 
          requestId: message.requestId,
          ok: false, 
          error: `Unknown tool: ${message.tool}` 
        })
        return
      }

      try {
        const result = await fn(message.args || {})
        sendToBackend({ type: 'TOOL_RESPONSE', requestId: message.requestId, ok: true, result })
      } catch (error) {
        sendToBackend({ 
          type: 'TOOL_RESPONSE', 
          requestId: message.requestId, 
          ok: false, 
          error: error.message 
        })
      }
    } catch (error) {
      console.error('Invalid message from backend:', error)
    }
  }

  ws.onclose = () => {
    ws = null
    reconnectTimeout = setTimeout(connectWebSocket, 3000)
  }
}

function sendToBackend(data) {
  if (ws?.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data))
  }
}

connectWebSocket()

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (!tab) throw new Error('No active tab')
  return { id: tab.id, url: tab.url, title: tab.title, favIconUrl: tab.favIconUrl }
}

async function captureScreenshot() {
  return { dataUrl: await chrome.tabs.captureVisibleTab(undefined, { format: 'png' }) }
}

async function navigateTo({ url }) {
  if (!url) throw new Error('url is required')
  const { id } = await getActiveTab()
  console.log(`Navigating tab ${id} to ${url}`)
  const updated = await chrome.tabs.update(id, { url })
  return { id: updated.id, url: updated.url }
}

async function goBack() {
  await chrome.tabs.goBack((await getActiveTab()).id)
}

async function goForward() {
  await chrome.tabs.goForward((await getActiveTab()).id)
}

async function reloadTab() {
  await chrome.tabs.reload((await getActiveTab()).id)
}

// send message to content.js script

async function content(action, args = {}) {
  const { id } = await getActiveTab()
  console.log('📤 Sending to content.js:', { action, args })
  
  try {
    const res = await chrome.tabs.sendMessage(id, { type: 'CONTENT', action, args })
    console.log('📥 Response from content.js:', res)
    
    if (!res?.ok) throw new Error(res?.error || 'content script failed')
    return res.result
  } catch (error) {
    // If content script not loaded, inject it and retry
    if (error.message.includes('Receiving end does not exist')) {
      console.log('⚠️ Content script not loaded, injecting...')
      try {
        await chrome.scripting.executeScript({
          target: { tabId: id },
          files: ['content.js']
        })
        console.log('✅ Content script injected, retrying...')
        
        // Wait for script to initialize
        await new Promise(resolve => setTimeout(resolve, 100))
        
        // Retry the command
        const res = await chrome.tabs.sendMessage(id, { type: 'CONTENT', action, args })
        if (!res?.ok) throw new Error(res?.error || 'content script failed')
        return res.result
      } catch (injectError) {
        console.error('❌ Failed to inject:', injectError.message)
        throw new Error('Cannot inject on this page (chrome://, extensions, etc.)')
      }
    }
    console.error('❌ Error:', error.message)
    throw error
  }
}

const snapshot = () => content('snapshot')
const click = (args) => content('click', args)
const type = (args) => content('type', args)
const scroll = (args) => content('scroll', args)
// end of content.js script

const tools = {
  getActiveTab,
  captureScreenshot,
  navigateTo,
  goBack,
  goForward,
  reloadTab,
  snapshot,
  click,
  type,
  scroll,
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== 'RUN_TOOL') return

  const fn = tools[message.tool]
  if (!fn) {
    sendResponse({ ok: false, error: `Unknown tool: ${message.tool}` })
    return true
  }

  fn(message.args || {})
    .then((result) => sendResponse({ ok: true, result }))
    .catch((error) => sendResponse({ ok: false, error: error.message }))

  return true
})
