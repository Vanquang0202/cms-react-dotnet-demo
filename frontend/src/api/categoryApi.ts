import type { Category, CategoryInput } from '../types/category'

// Địa chỉ API lấy từ biến môi trường Vite, mặc định gọi backend local ở cổng 5080.
const base = `${import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5080'}/api/categories`

/** Gửi HTTP theo url và init. Promise trả dữ liệu kiểu T khi thành công, hoặc báo lỗi. */
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  // B1: fetch gửi request. await chờ phản hồi hoặc lỗi kết nối.
  let response: Response
  try {
    response = await fetch(url, init)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new Error('Không kết nối được API.')
  }
  // B2: Với HTTP lỗi, ưu tiên chi tiết validation, rồi đến tiêu đề lỗi hoặc mã HTTP.
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    const errors = body?.errors as Record<string, string[]> | undefined
    throw new Error(errors ? Object.values(errors).flat().join(' ') :
      body?.title ?? `Yêu cầu thất bại (${response.status}).`)
  }
  // B3: 204 không có body. Phản hồi thành công khác được đọc dưới dạng JSON.
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

/** Tạo cấu hình fetch từ HTTP method và dữ liệu form hoặc trạng thái. */
function payload(method: string, input: CategoryInput | Pick<CategoryInput, 'isActive'>): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }
}

export const categoryApi = {
  /** GET /api/categories?search=… trả danh sách. signal cho phép hủy lần tải cũ. */
  list(search: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ search })
    return request<Category[]>(`${base}?${query}`, { signal })
  },
  /** GET /api/categories/{id} lấy một danh mục để điền form sửa. */
  get(id: number) {
    return request<Category>(`${base}/${id}`)
  },
  /** POST /api/categories gửi JSON từ form thêm và nhận danh mục vừa tạo. */
  create(input: CategoryInput) {
    return request<Category>(base, payload('POST', input))
  },
  /** PUT /api/categories/{id} gửi thông tin đã sửa. API thành công trả 204. */
  update(id: number, input: CategoryInput) {
    return request<void>(`${base}/${id}`, payload('PUT', input))
  },
  /** PUT cùng đường dẫn cập nhật, chỉ gửi isActive cho ID đã xác nhận. Thành công trả 204. */
  updateStatus(id: number, isActive: boolean) {
    return request<void>(`${base}/${id}`, payload('PUT', { isActive }))
  },
}
