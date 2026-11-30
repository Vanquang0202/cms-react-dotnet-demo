import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import type { Category, CategoryInput } from '../types/category'

// CategoryPage truyền danh mục đang sửa, trạng thái chờ và các callback xử lý form.
interface Props {
  category: Category | null
  pending: boolean
  feedback: ReactNode
  onValidationError: (text: string) => void
  onCancel: () => void
  onSave: (input: CategoryInput) => Promise<void>
}

/** Render form trong dialog. category là null khi thêm, có dữ liệu khi sửa. */
export function CategoryForm({ category, pending, feedback, onValidationError, onCancel, onSave }: Props) {
  // Dữ liệu nhập nằm trong state. Khi mở form sửa, giá trị ban đầu lấy từ danh mục.
  const [input, setInput] = useState<CategoryInput>({
    code: category?.code ?? '',
    name: category?.name ?? '',
    description: category?.description ?? '',
    isActive: category?.isActive ?? true,
  })

  /** Nhận sự kiện submit, kiểm tra ô nhập rồi chờ onSave của CategoryPage xử lý API. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    // B1: Chặn submit mặc định của trình duyệt để trang không tải lại.
    event.preventDefault()
    // B2: Cắt khoảng trắng và dừng nếu mã hoặc tên rỗng.
    const code = input.code.trim()
    const name = input.name.trim()
    if (!code || !name) {
      onValidationError('Nhập mã và tên danh mục.')
      return
    }
    // B3: Chuyển dữ liệu đã kiểm tra cho trang. Form không tự gọi API.
    await onSave({ ...input, code, name })
  }

  return (
    <form onSubmit={submit} aria-label={category ? 'Sửa danh mục' : 'Thêm danh mục'}>
      <h2>{category ? 'Sửa danh mục' : 'Thêm danh mục'}</h2>
      <fieldset disabled={pending}>
        {/* onChange lấy giá trị mới từ ô nhập và cập nhật trường tương ứng trong state. */}
        <label>Mã danh mục<input autoFocus required maxLength={100} value={input.code}
          onChange={event => setInput({ ...input, code: event.target.value })} /></label>
        <label>Tên danh mục<input required maxLength={200} value={input.name}
          onChange={event => setInput({ ...input, name: event.target.value })} /></label>
        <label>Mô tả<textarea rows={4} maxLength={1000} value={input.description}
          onChange={event => setInput({ ...input, description: event.target.value })} /></label>
        <label className="check"><input type="checkbox" checked={input.isActive}
          onChange={event => setInput({ ...input, isActive: event.target.checked })} /> Đang hoạt động</label>
      </fieldset>
      {feedback}
      <div className="actions">
        <button type="button" className="secondary" disabled={pending} onClick={onCancel}>Hủy</button>
        <button disabled={pending}>{pending ? 'Đang lưu…' : 'Lưu danh mục'}</button>
      </div>
    </form>
  )
}
