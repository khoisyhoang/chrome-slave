function visible(el) {
  if (!el) return false
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
}

function byRef(ref) {
  return document.querySelector(`[data-agent-ref="${ref}"]`)
}

function snapshot() {
  const els = [...document.querySelectorAll(
    'a[href], button, input, select, textarea, [role="button"], [contenteditable="true"]',
  )].filter(visible)

  const elements = els.map((el, i) => {
    const ref = i + 1
    el.dataset.agentRef = String(ref)
    return {
      ref,
      tag: el.tagName.toLowerCase(),
      name: el.getAttribute('aria-label') || el.innerText?.trim()?.slice(0, 80) || el.placeholder || '',
      value: el.value,
    }
  })

  return { url: location.href, title: document.title, elements }
}

function click({ ref }) {
  const el = byRef(ref)
  if (!el) throw new Error(`No element ref ${ref}`)
  el.click()
  return { ok: true }
}

function type({ ref, text }) {
  const el = byRef(ref)
  if (!el) throw new Error(`No element ref ${ref}`)
  el.focus()
  el.value = text ?? ''
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
  return { ok: true }
}

function scrollPage({ y = 400 } = {}) {
  console.log('scroll:', y)
  window.scrollBy({
    top: y,
    left: 0,
    behavior: 'smooth'
  })
  return { ok: true, scrollY: window.scrollY }
}

const actions = { snapshot, click, type, scroll: scrollPage }

console.log('🔵 Content script loaded!', location.href)

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  console.log("🟢 Message received:", msg)
  if (msg?.type !== 'CONTENT') return
  try {
    const fn = actions[msg.action]
    if (!fn) throw new Error(`Unknown action: ${msg.action}`)
    sendResponse({ ok: true, result: fn(msg.args || {}) })
  } catch (e) {
    sendResponse({ ok: false, error: String(e.message || e) })
  }
  return true
})
