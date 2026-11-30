/** Dữ liệu form gửi khi thêm hoặc sửa đầy đủ. */
export interface CategoryInput {
  code: string
  name: string
  description: string
  isActive: boolean
}

/** Dữ liệu API trả về, có ID và ngày tạo. Mô tả có thể là null. */
export interface Category extends Omit<CategoryInput, 'description'> {
  id: number
  description: string | null
  createdAt: string
}
