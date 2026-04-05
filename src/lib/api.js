const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000'

async function api(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data.error || 'Request failed'), { status: res.status, data })
  return data
}

export const signup = (user_id, email) => api('POST', '/signup', { user_id, email })
export const getBalance = (user_id) => api('GET', `/balance?user_id=${encodeURIComponent(user_id)}`)
export const getHistory = (user_id) => api('GET', `/history?user_id=${encodeURIComponent(user_id)}`)
export const generate = (user_id, prompt, style, length) =>
  api('POST', '/generate', { user_id, prompt, style, length })
