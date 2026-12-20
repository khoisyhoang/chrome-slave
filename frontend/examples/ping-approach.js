// Alternative approach: Ping first, then inject if needed

async function ensureContentScriptLoaded(tabId) {
  try {
    // Try to ping the content script
    const response = await chrome.tabs.sendMessage(tabId, { type: 'PING' })
    if (response?.pong) {
      console.log('✅ Content script already loaded')
      return true
    }
  } catch (error) {
    console.log('⚠️ Content script not loaded, injecting...')
    try {
      await chrome.scripting.executeScript({
        target: { tabId },
        files: ['content.js']
      })
      console.log('✅ Content script injected')
      return true
    } catch (injectError) {
      console.error('❌ Cannot inject on this page:', injectError.message)
      return false
    }
  }
}

// In content.js, add:
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'PING') {
    sendResponse({ pong: true })
    return true
  }
  // ... rest of your handlers
})

// Usage:
async function executeAction(action, args) {
  const { id } = await getActiveTab()
  
  // Ensure content script is loaded first
  const isLoaded = await ensureContentScriptLoaded(id)
  if (!isLoaded) {
    throw new Error('Cannot use this feature on protected pages')
  }
  
  // Now send the actual command
  return await chrome.tabs.sendMessage(id, { type: 'CONTENT', action, args })
}
