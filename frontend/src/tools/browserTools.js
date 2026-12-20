import { tool } from '@langchain/core/tools'
import { z } from 'zod'

/** Call a tool registered in background.js */
function runTool(name, args = {}) {
  return new Promise((resolve, reject) => {
    // Check if chrome APIs are available
    if (typeof chrome === 'undefined' || !chrome.runtime) {
      reject(new Error('Chrome extension API not available. Are you running this in an extension context?'))
      return
    }
    
    chrome.runtime.sendMessage({ type: 'RUN_TOOL', tool: name, args }, (res) => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else if (!res?.ok) reject(new Error(res?.error || 'Tool failed'))
      else resolve(res.result)
    })
  })
}

export const getActiveTab = tool(
  async () => runTool('getActiveTab'),
  {
    name: 'getActiveTab',
    description: 'Get the active browser tab (id, url, title). Call this first if you need tab context.',
    schema: z.object({}),
  },
)

export const captureScreenshot = tool(
  async () => runTool('captureScreenshot'),
  {
    name: 'captureScreenshot',
    description: 'Capture a PNG screenshot of the visible area of the active tab. Returns a data URL.',
    schema: z.object({}),
  },
)

export const navigateTo = tool(
  async ({ url }) => runTool('navigateTo', { url }),
  {
    name: 'navigateTo',
    description: 'Navigate the active tab to a URL.',
    schema: z.object({
      url: z.string().describe('Full URL to open, e.g. https://example.com'),
    }),
  },
)

export const goBack = tool(
  async () => runTool('goBack'),
  {
    name: 'goBack',
    description: 'Go back in the active tab history.',
    schema: z.object({}),
  },
)

export const goForward = tool(
  async () => runTool('goForward'),
  {
    name: 'goForward',
    description: 'Go forward in the active tab history.',
    schema: z.object({}),
  },
)

export const reloadTab = tool(
  async () => runTool('reloadTab'),
  {
    name: 'reloadTab',
    description: 'Reload the active tab.',
    schema: z.object({}),
  },
)

export const snapshot = tool(
  async () => runTool('snapshot'),
  {
    name: 'snapshot',
    description:
      'Get a structured snapshot of interactive elements on the page. Each element has a ref number. Always call this before click or type so you know which refs to use.',
    schema: z.object({}),
  },
)

export const click = tool(
  async ({ ref }) => runTool('click', { ref }),
  {
    name: 'click',
    description: 'Click an element by its ref from snapshot.',
    schema: z.object({
      ref: z.number().describe('Element ref from the latest snapshot'),
    }),
  },
)

export const typeText = tool(
  async ({ ref, text }) => runTool('type', { ref, text }),
  {
    name: 'type',
    description: 'Type text into an input/textarea by its ref from snapshot. Replaces existing value.',
    schema: z.object({
      ref: z.number().describe('Element ref from the latest snapshot'),
      text: z.string().describe('Text to type into the element'),
    }),
  },
)

export const scroll = tool(
  async ({ y }) => runTool('scroll', { y }),
  {
    name: 'scroll',
    description: 'Scroll the page vertically. Positive y scrolls down, negative scrolls up.',
    schema: z.object({
      y: z.number().optional().describe('Pixels to scroll (default 400)'),
    }),
  },
)

export const browserTools = [
  getActiveTab,
  captureScreenshot,
  navigateTo,
  goBack,
  goForward,
  reloadTab,
  snapshot,
  click,
  typeText,
  scroll,
]
