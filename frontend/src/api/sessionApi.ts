export interface Account {
  id: string
  email: string
  isAdmin: boolean
}

export interface Credentials {
  email: string
  password: string
}

// Dùng cùng hostname local để cookie SameSite=Lax hoạt động ở hai port.
export const apiBase = import.meta.env.VITE_API_BASE_URL ??
  (import.meta.env.DEV ? `http://${window.location.hostname}:5080` : '')

export class ApiError extends Error {
  /** Giữ HTTP status để giao diện phân biệt phiên hết hạn và quyền bị từ chối. */
  constructor(public readonly status: number, message: string) {
    super(message)
  }
}

/** API client dùng chung. Gửi cookie và trả JSON, hoặc ném lỗi có thông tin HTTP. */
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  // B1: Request ghi lấy token CSRF theo phiên hiện tại và gửi kèm header.
  const headers = new Headers(init?.headers)
  if (init?.method && init.method !== 'GET') {
    const csrf = await request<{ token: string }>('/api/auth/csrf')
    headers.set('X-CSRF-TOKEN', csrf.token)
  }

  // B2: credentials cho phép trình duyệt gửi và nhận cookie dù API khác port.
  let response: Response
  try {
    response = await fetch(apiBase + path, { ...init, headers, credentials: 'include' })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error('Không kết nối được API.')
  }

  // B3: 401 là thiếu phiên hợp lệ, 403 là đã đăng nhập nhưng thiếu quyền.
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const errors = body?.errors as Record<string, string[]> | undefined
    if (response.status === 401 && path !== '/api/auth/login' && path !== '/api/auth/session')
      window.dispatchEvent(new Event('session-expired'))

    const message = errors ? Object.values(errors).flat().join(' ') :
      body?.title ?? (response.status === 401 ? 'Phiên đăng nhập đã hết hạn.' :
        response.status === 403 ? 'Bạn không có quyền thực hiện thao tác này.' :
        response.status === 429 ? 'Bạn thử quá nhiều lần. Hãy đợi một phút.' :
        `Yêu cầu thất bại (${response.status}).`)
    throw new ApiError(response.status, message)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

/** Gửi email và mật khẩu dạng JSON khi form đăng nhập hoặc tạo tài khoản được gửi. */
function accountPost<T>(path: string, input: Credentials) {
  return request<T>(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input),
  })
}

export const sessionApi = {
  /** GET session khi mở trang hoặc sau login. Trả tài khoản từ cookie đã xác thực. */
  session(signal?: AbortSignal) {
    return request<Account>('/api/auth/session', { signal })
  },
  /** POST login cấp cookie khi email và mật khẩu hợp lệ. */
  login(input: Credentials) {
    return accountPost<void>('/api/auth/login', input)
  },
  /** POST register tạo tài khoản User và trả thông tin cơ bản. */
  register(input: Credentials) {
    return accountPost<Account>('/api/auth/register', input)
  },
  /** POST users chỉ dành cho Admin. Trả User mới. */
  createUser(input: Credentials) {
    return accountPost<Account>('/api/users', input)
  },
  /** POST logout thu hồi phiên và xóa cookie xác thực. */
  logout() {
    return request<void>('/api/auth/logout', { method: 'POST' })
  },
}
