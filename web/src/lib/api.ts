// Typed fetch client for the Fitness OS API. All paths are relative
// ("/api/...") so the Vite dev proxy handles the origin in development
// and same-origin serving handles it in production (run.sh serves web/dist
// and the API from the same uvicorn process).

export class ApiError extends Error {
  status: number

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (!res.ok) {
    let detail = res.statusText
    try {
      const data = await res.json()
      if (data && typeof data.detail === 'string') {
        detail = data.detail
      }
    } catch {
      // response body was not JSON; fall back to statusText
    }
    throw new ApiError(res.status, detail)
  }

  if (res.status === 204) {
    return undefined as T
  }

  return (await res.json()) as T
}

export const api = {
  get<T>(path: string): Promise<T> {
    return request<T>('GET', path)
  },
  post<T>(path: string, body?: unknown): Promise<T> {
    return request<T>('POST', path, body ?? {})
  },
  put<T>(path: string, body?: unknown): Promise<T> {
    return request<T>('PUT', path, body ?? {})
  },
  patch<T>(path: string, body?: unknown): Promise<T> {
    return request<T>('PATCH', path, body ?? {})
  },
}
