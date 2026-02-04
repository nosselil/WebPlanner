/**
 * Netlify serverless function: proxies chat to DeepSeek API.
 * API key must be set in Netlify env (DEEPSEEK_API_KEY) or in .env for local dev.
 * Never commit your API key.
 */

const DEEPSEEK_API = 'https://api.deepseek.com/v1/chat/completions'

exports.handler = async (event) => {
  console.log('[chat] function invoked', { method: event.httpMethod, path: event.path })
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method Not Allowed' }
  }

  const apiKey = process.env.DEEPSEEK_API_KEY
  console.log('[chat] DEEPSEEK_API_KEY set:', !!apiKey)
  if (!apiKey) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'DEEPSEEK_API_KEY not configured' }),
    }
  }

  let body
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON body' }),
    }
  }

  const { messages } = body
  if (!Array.isArray(messages) || messages.length === 0) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'messages array required' }),
    }
  }

  try {
    const res = await fetch(DEEPSEEK_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages,
        max_tokens: 2048,
      }),
    })

    const raw = await res.text()
    console.log('[chat] DeepSeek API response', { status: res.status, bodyLength: raw?.length })
    let data
    try {
      data = raw ? JSON.parse(raw) : {}
    } catch {
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ error: 'Invalid response from chat API' }),
      }
    }

    if (!res.ok) {
      return {
        statusCode: res.status,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message || 'Chat request failed' }),
    }
  }
}
