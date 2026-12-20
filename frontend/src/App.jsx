import { useEffect, useState } from 'react'
import './App.css'

const SUGGESTIONS = ['Summarize this page', 'Extract all links', 'Fill this form', 'Find pricing data']

const CHAT_URL = 'ws://localhost:8000/chat'

export default function App() {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState([])
  const [socket, setSocket] = useState(null)
  const [isBusy, setIsBusy] = useState(false)
  // const tab = useActiveTab()
  console.log("messages,", messages);

  useEffect(() => {
    const connection = new WebSocket(CHAT_URL)

    connection.onopen = () => setSocket(connection)

    connection.onmessage = (event) => {
      const message = JSON.parse(event.data)
      if (message.type === 'MESSAGE') {
        setMessages((currentMessages) => [...currentMessages, {
          id: message.id,
          role: 'assistant',
          content: message.content.trim(),
        }])
        setIsBusy(false)
      }
      if (message.type === 'TOOL_START') {
        setMessages((currentMessages) => [...currentMessages, {
          id: message.id,
          type: 'tool',
          name: message.name,
          status: 'running',
        }])
      }
      if (message.type === 'TOOL_END') {
        setMessages((currentMessages) => currentMessages.map((item) =>
          item.type === 'tool' && item.id === message.id
            ? { ...item, status: 'complete' }
            : item
        ))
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
  }, [CHAT_URL])

  const submit = (text) => {
    const content = text.trim()
    if (!content || isBusy || !socket || socket.readyState !== WebSocket.OPEN) return

    const newMessage = [
      ...messages,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: text,
      }
    ]
    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: crypto.randomUUID(),
        role: 'user',
        content: text,
      }
    ])
    socket.send(JSON.stringify({
      messages: newMessage,
    }))
    setIsBusy(true)
    setInput('')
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
          {messages.length === 0 ? (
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
          ) : (
            messages.map((message) => (
              message.type === 'tool' ? (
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
              ) : (
                <div key={message.id} className={`row ${message.role}`}>
                  {message.role === 'assistant' && <span className="avatar">⚡</span>}
                  <div className="bubble text-wrap">
                    {message.content.split('\n').map((line, index) => (
                      <p key={index}>{line}</p>
                    ))}
                  </div>
                </div>
              )
            ))
          )}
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
