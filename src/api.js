// Menghubungi backend Ramein
const API = (import.meta.env.VITE_API_URL || 'https://ramein-server.vercel.app').replace(/\/$/, '')
export const liveUrl = `${API.replace(/^http/, 'ws')}/live`

export class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status // 0: server tidak terjangkau
  }
}

export async function request(method, path, { token, body } = {}) {
  let response
  try {
    response = await fetch(API + path, {
      method,
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    })
  } catch {
    throw new ApiError(0, '')
  }
  const answer = await response.json().catch(() => null)
  if (!response.ok) throw new ApiError(response.status, answer?.error || '')
  return answer
}
