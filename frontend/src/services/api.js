const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'
const SESSION_KEYS = ['accessToken', 'refreshToken', 'user', 'role']

let refreshPromise

export function clearSession() {
  SESSION_KEYS.forEach((key) => localStorage.removeItem(key))
}

function redirectToLogin() {
  clearSession()
  if (window.location.pathname !== '/login') window.location.assign('/login')
}

async function renewAccessToken() {
  const refreshToken = localStorage.getItem('refreshToken')
  if (!refreshToken) throw new Error('Your session has expired. Please sign in again.')

  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok || !result.success || !result.data?.accessToken) {
    throw new Error(result.message || 'Unable to refresh your session.')
  }
  localStorage.setItem('accessToken', result.data.accessToken)
  return result.data.accessToken
}

async function getAccessToken() {
  if (!refreshPromise) {
    refreshPromise = renewAccessToken()
      .catch((error) => {
        redirectToLogin()
        throw error
      })
      .finally(() => {
        refreshPromise = undefined
      })
  }
  return refreshPromise
}

export async function api(path, options = {}) {
  const { retry = true, ...requestOptions } = options
  const headers = new Headers(requestOptions.headers || {})
  if (!(requestOptions.body instanceof FormData)) headers.set('Content-Type', 'application/json')
  const accessToken = localStorage.getItem('accessToken')
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`)

  const response = await fetch(`${API_BASE_URL}${path}`, { ...requestOptions, headers })
  const isPublicAuthRequest = ['/auth/login', '/auth/register', '/auth/refresh'].includes(path)
  if (response.status === 401 && retry && accessToken && !isPublicAuthRequest) {
    const freshToken = await getAccessToken()
    headers.set('Authorization', `Bearer ${freshToken}`)
    return api(path, { ...requestOptions, headers, retry: false })
  }

  const result = await response.json().catch(() => ({}))
  if (!response.ok || result.success === false) {
    const error = new Error(result.message || result.error || 'Something went wrong. Please try again.')
    error.status = response.status
    throw error
  }
  return result
}

export const get = (path) => api(path)
export const post = (path, body) => api(path, { method: 'POST', body: JSON.stringify(body) })
export const patch = (path, body) => api(path, { method: 'PATCH', body: JSON.stringify(body) })
export const remove = (path) => api(path, { method: 'DELETE' })
