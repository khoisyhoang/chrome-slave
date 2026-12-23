import { useCallback, useEffect, useState } from 'react'
import './App.css'

const SUGGESTIONS = ['Summarize this page', 'Extract all links', 'Fill this form', 'Find pricing data']

const CHAT_URL = 'ws://localhost:8000/chat'

export default function App() {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [socket, setSocket] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  // const tab = useActiveTab()
  console.log("🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀🚀", messages)

  const handleMessageReceive = useCallback((message) => {
    setMessages((currentMessages) => [...currentMessages, {
      ...message,
      content: message.content.trim(),
    }])
    setIsBusy(false)
  }, [])

  const handleToolReceive = useCallback((message) => {
    if (message.type === 'TOOL_START') {
      setMessages((currentMessages) => [
        ...currentMessages,
        { ...message, role: 'tool' },
      ])
      return
    }

    setMessages((currentMessages) => currentMessages.map((item) =>
      item.id === message.id
        ? { ...message, role: 'tool' }
        : item
    ))
  }, [])

  useEffect(() => {
    const connection = new WebSocket(CHAT_URL)

    connection.onopen = () => setSocket(connection)

    connection.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.type === 'MESSAGE') {
        handleMessageReceive(message)
      } else if (message.type === 'TOOL_START' || message.type === 'TOOL_END') {
        handleToolReceive(message)
      }
    }
    connection.onclose = () => {
      console.log('WebSocket connection closed')
      setSocket(null)
    }
    connection.onerror = () => {
      setIsBusy(false)
      console.error('WebSocket error occurred')
    }

    return () => connection.close()
  }, [handleMessageReceive, handleToolReceive])

  const submit = (text) => {
    const content = text.trim()
    if (!content || isBusy || !socket || socket.readyState !== WebSocket.OPEN) return

    const userMessage = {
      id: crypto.randomUUID(),
      type: 'human',
      content: text,
    }
    setMessages([...messages, userMessage])
    // Send only human message 
    socket.send(JSON.stringify({
      message: {
        type: userMessage.type,
        content: userMessage.content,
      },
    }
    ))

    setIsBusy(true)
    setInput('')
  }

  const renderMessage = useCallback((message) => {
    const role = message.role ?? message.type
    if (role === 'tool') {
      return (
        <div
          key={message.id}
          className={`tool-event ${message.status}`}
          role="status"
        >
          <span className="tool-indicator" aria-hidden="true" />
          <span>
            {message.status === 'running' ? 'Running' : 'Completed'}{' '}
            <code>{message.name}</code>
          </span>
        </div>
      )
    }

    return (
      <div key={message.id} className={`row ${role}`}>
        {role === 'assistant' && <span className="avatar">⚡</span>}
        <div className="bubble text-wrap">
          {message.content.split('\n').map((line, index) => (
            <p key={index}>{line}</p>
          ))}
        </div>
      </div>
    )
  }, [])

  const renderMessageList = () => {
    if (messages.length === 0) {
      return (
        <div className="empty">
          <span className="logo big">⚡</span>
          <h2>Select Target Operation</h2>
          <p>Issue commands to interact with page elements — agent will execute in real-time within the active browser context.</p>
          <div className="suggestions">
            {SUGGESTIONS.map((text) => (
              <button key={text} type="button" onClick={() => submit(text)}>
                {text}
              </button>
            ))}
          </div>
        </div>
      )
    }

    return messages.map(renderMessage)
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <span className="logo">⚡</span>
          <div>
            <h1>Pilot</h1>
            <p className="eyebrow">Browser Agent</p>
          </div>
        </div>
      </header>

      {/* {tab && (
        <div className="context-chip">
          {tab.favIconUrl ? <img src={tab.favIconUrl} alt="" /> : <span>🌐</span>}
          <span>{tab.title}</span>
        </div>
      )} */}

      <div className="messages">
        {renderMessageList()}
      </div>

      <form
        className="composer"
        onSubmit={(event) => {
          event.preventDefault()
          submit(input)
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Enter command..."
        // disabled={isBusy}
        />
        <button type="submit" aria-label="Send">
          {isBusy ? <span className="spinner" /> : '↑'}
        </button>
      </form>
    </main>
  )
}
