import { useState, useRef, useEffect } from 'react'
import './Chat.css'

export interface Message {
  role: 'user' | 'assistant'
  content: string
}

const CHAT_API = '/.netlify/functions/chat'

interface ChatProps {
  messages: Message[]
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>
}

function Chat({ messages, setMessages }: ChatProps) {
  // Debug: log resolved Chat API URL on mount (DeepSeek is called via Netlify function)
  useEffect(() => {
    const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${CHAT_API}` : CHAT_API
    console.log('[Chat] API endpoint:', { relative: CHAT_API, full: fullUrl, origin: typeof window !== 'undefined' ? window.location.origin : 'ssr' })
  }, [])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const resetChat = () => {
    setMessages([])
    setError(null)
  }

  useEffect(() => {
    listRef.current?.scrollTo(0, listRef.current.scrollHeight)
  }, [messages])

  const send = async () => {
    const text = input.trim()
    if (!text || loading) return

    const userMessage: Message = { role: 'user' as const, content: text }
    setMessages((prev) => [...prev, userMessage])
    setInput('')
    setLoading(true)
    setError(null)

    const chatMessages = [...messages, userMessage].map((m) => ({
      role: m.role,
      content: m.content,
    }))

    const url = CHAT_API
    const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${url}` : url
    const body = JSON.stringify({ messages: chatMessages })
    console.log('[Chat] Sending request', {
      url,
      fullUrl,
      method: 'POST',
      messageCount: chatMessages.length,
      bodySize: body.length,
      bodyPreview: body.slice(0, 120) + (body.length > 120 ? '…' : ''),
    })

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
      })

      const responseText = await res.text()
      console.log('[Chat] Response', {
        requestUrl: fullUrl,
        responseUrl: res.url,
        status: res.status,
        statusText: res.statusText,
        ok: res.ok,
        bodyLength: responseText.length,
        bodyPreview: responseText.slice(0, 300) + (responseText.length > 300 ? '…' : ''),
      })

      if (res.status === 404) {
        console.warn('[Chat] 404 — function not deployed or wrong path. Check: requestUrl, responseUrl, and that Netlify deployed netlify/functions/ (DeepSeek key is used inside that function).')
        setError(
          'Chat API not found. Deploy with Netlify (connect Git or run "netlify deploy") so the serverless function is included—uploading only the dist folder does not deploy functions.'
        )
        setLoading(false)
        return
      }

      let data: { error?: string | { message?: string }; choices?: Array<{ message?: { content?: string } }> }
      try {
        data = responseText ? JSON.parse(responseText) : {}
      } catch (parseErr) {
        console.error('[Chat] JSON parse failed', {
          status: res.status,
          bodyLength: responseText.length,
          bodyPreview: responseText.slice(0, 500),
          parseError: parseErr,
        })
        setError(res.ok ? 'Invalid response from server' : `Error ${res.status}: ${responseText.slice(0, 80)}${responseText.length > 80 ? '…' : ''}`)
        setLoading(false)
        return
      }

      if (!res.ok) {
        const errMsg = data.error && typeof data.error === 'object' ? data.error.message : (data.error as string) || `Error ${res.status}`
        console.warn('[Chat] Non-OK response', { status: res.status, data, errMsg })
        setError(errMsg ?? `Error ${res.status}`)
        setLoading(false)
        return
      }

      const content = data.choices?.[0]?.message?.content ?? ''
      if (content) {
        console.log('[Chat] Assistant reply length:', content.length)
        setMessages((prev) => [...prev, { role: 'assistant' as const, content }])
      } else {
        console.warn('[Chat] No content in choices', { data })
      }
    } catch (err) {
      console.error('[Chat] fetch failed', {
        error: err,
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        url: fullUrl,
      })
      setError(err instanceof Error ? err.message : 'Request failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="chat">
      <div className="chat-header-row">
        <h2 className="chat-title">Chat</h2>
        <button
          type="button"
          className="chat-reset"
          onClick={resetChat}
          disabled={loading}
          title="Clear chat history"
          aria-label="Reset chat"
        >
          Reset
        </button>
      </div>
      <div className="chat-messages" ref={listRef}>
        {messages.length === 0 && (
          <p className="chat-placeholder">Send a message to start chatting with DeepSeek.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`}>
            <span className="chat-role">{m.role === 'user' ? 'You' : 'DeepSeek'}</span>
            <div className="chat-content">{m.content}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-bubble assistant">
            <span className="chat-role">DeepSeek</span>
            <div className="chat-content chat-typing">…</div>
          </div>
        )}
      </div>
      {error && <p className="chat-error">{error}</p>}
      <div className="chat-input-row">
        <textarea
          id="chat-message-input"
          name="chat-message"
          className="chat-input"
          placeholder="Type a message..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
          rows={2}
          disabled={loading}
          aria-label="Chat message"
        />
        <button
          type="button"
          className="chat-send"
          onClick={send}
          disabled={loading || !input.trim()}
        >
          Send
        </button>
      </div>
    </div>
  )
}

export default Chat
