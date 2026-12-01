import type { Category, CategoryInput } from '../types/category'

import { request } from './sessionApi'

const base = '/api/categories'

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
