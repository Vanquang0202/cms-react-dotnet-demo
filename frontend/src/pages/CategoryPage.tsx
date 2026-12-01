import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { categoryApi } from '../api/categoryApi'
import { CategoryForm } from '../components/CategoryForm'
import type { Category, CategoryInput } from '../types/category'

type Editor = { category: Category | null }
type Notice = { ok: boolean; text: string; scope?: 'dialog' }

/** Hiển thị notice và gọi onClose khi bấm X. Component này chỉ render giao diện. */
function NoticeBanner({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return (
    <div className={`feedback ${notice.ok ? 'notice' : 'error'}`}>
      <span role={notice.ok ? 'status' : 'alert'}>{notice.text}</span>
      <button type="button" className="feedback-close" aria-label="Đóng thông báo" onClick={onClose}>×</button>
    </div>
  )
}

/** Trang danh mục do main.tsx render. Điều phối bảng, hộp thoại và các lời gọi categoryApi. */
export function CategoryPage({ canManage }: { canManage: boolean }) {
  // B1: App truyền quyền hiển thị từ thông tin phiên. Backend tự kiểm tra quyền khi ghi.
  // useState giữ dữ liệu giữa các lần render. Hàm set yêu cầu React render với giá trị mới.
  // draft là từ khóa đang nhập, search là từ khóa đã gửi, revision yêu cầu tải lại bảng.
  const [rows, setRows] = useState<Category[]>([])
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [revision, setRevision] = useState(0)
  // loading và listFailed điều khiển ba phần hiển thị: đang tải, thử lại và bảng dữ liệu.
  const [loading, setLoading] = useState(true)
  const [listFailed, setListFailed] = useState(false)
  // editor mở form thêm/sửa. statusTarget mở xác nhận bật/tắt cho một danh mục.
  const [editor, setEditor] = useState<Editor | null>(null)
  const [statusTarget, setStatusTarget] = useState<Category | null>(null)
  // pending khóa thao tác trong lúc chờ API. notice chứa thông báo của trang hoặc hộp thoại.
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const toggling = useRef(false)
  const mounted = useRef(false)

  // useEffect chạy sau render. Effect này theo dõi vòng đời để bỏ qua phản hồi khi đã rời trang.
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // Khi notice đổi, đặt timer mới. Cleanup hủy timer cũ hoặc timer của trang đã unmount.
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => {
      setNotice(current => current === notice ? null : current)
    }, notice.ok ? 3000 : 5000)
    return () => window.clearTimeout(timer)
  }, [notice])

  /** Nhận nội dung lỗi từ form hoặc API và lưu vào notice của hộp thoại. */
  function showDialogError(text: string) {
    setNotice({ ok: false, text, scope: 'dialog' })
  }

  // Chạy khi mở trang, đổi từ khóa đã gửi hoặc tăng revision sau khi lưu.
  useEffect(() => {
    // B1: Bật loading và gửi GET kèm từ khóa. Backend lọc theo mã hoặc tên.
    const controller = new AbortController()
    setLoading(true)
    setListFailed(false)
    categoryApi.list(search, controller.signal)
      // B2: Khi Promise có kết quả, đưa danh sách vào state để React render bảng.
      .then(items => {
        if (!controller.signal.aborted) setRows(items)
      })
      // B3: Báo lỗi nếu tải thất bại và kết thúc loading. Bỏ qua request đã hủy.
      .catch((error: Error) => {
        if (!controller.signal.aborted) {
          setListFailed(true)
          setNotice(current => current ?? { ok: false, text: error.message })
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    // Yêu cầu cũ bị hủy khi từ khóa đổi, cần tải lại hoặc người dùng rời trang.
    return () => controller.abort()
  }, [search, revision])

  // Đồng bộ dialog HTML với state. Hai state đều rỗng thì đóng hộp thoại.
  useEffect(() => {
    if (editor || statusTarget) dialog.current?.showModal()
    else dialog.current?.close()
  }, [editor, statusTarget])

  /** Khi gửi form tìm kiếm, lấy từ khóa đang nhập và yêu cầu effect tải lại bảng. */
  function applySearch(event: FormEvent<HTMLFormElement>) {
    // B1: Giữ trang hiện tại và bỏ thông báo của thao tác trước.
    event.preventDefault()
    setNotice(null)
    // B2: Chốt từ khóa. Tăng revision để vẫn gọi GET khi tìm lại cùng từ khóa.
    setSearch(draft.trim())
    setRevision(value => value + 1)
  }

  /** Nút Sửa truyền ID vào đây. GET chi tiết rồi mở form với dữ liệu mới nhất. */
  async function openEdit(id: number) {
    // B1: Khóa thao tác trong lúc tải dữ liệu để sửa.
    setPending(true)
    setNotice(null)
    try {
      // B2: Chờ GET chi tiết. CategoryForm lấy dữ liệu để điền các ô khi mở.
      const category = await categoryApi.get(id)
      if (mounted.current) setEditor({ category })
    // B3: Nếu GET lỗi, báo trên trang và không mở form.
    } catch (error) {
      if (mounted.current) setNotice({ ok: false, text: (error as Error).message })
    } finally {
      if (mounted.current) setPending(false)
    }
  }

  /** CategoryForm gọi với dữ liệu đã kiểm tra. Chờ POST hoặc PUT, rồi cập nhật giao diện. */
  async function save(input: CategoryInput) {
    // B1: Chỉ lưu khi form đang mở. Khóa nút lưu và xóa thông báo cũ.
    if (!canManage || !editor) return
    setPending(true)
    setNotice(null)
    try {
      // B2: Có danh mục thì PUT sửa theo ID. Form thêm mới thì POST.
      if (editor.category) await categoryApi.update(editor.category.id, input)
      else await categoryApi.create(input)
      if (!mounted.current) return
      // B3: API thành công thì báo kết quả, đóng form và tăng revision để tải lại bảng.
      setNotice({ ok: true, text: editor.category ? 'Đã cập nhật danh mục.' : 'Đã thêm danh mục.' })
      setEditor(null)
      setRevision(value => value + 1)
    // B4: Giữ hộp thoại khi API lỗi, báo lỗi tại chỗ và mở lại thao tác.
    } catch (error) {
      if (mounted.current) showDialogError((error as Error).message)
    } finally {
      if (mounted.current) setPending(false)
    }
  }

  /** Hủy hoặc Esc gọi hàm này. Xóa state hộp thoại khi rảnh, không gửi API. */
  function closeDialog() {
    if (pending) return
    setEditor(null)
    setStatusTarget(null)
    setNotice(null)
  }

  /** Chỉ nút xác nhận gọi hàm này. PUT gửi IsActive mới cho ID của dòng đang chọn. */
  async function confirmStatus() {
    // B1: Chặn xác nhận lặp và tính trạng thái ngược với dòng đã chọn.
    if (!canManage || !statusTarget || pending || toggling.current) return
    toggling.current = true
    const { id, isActive: wasActive } = statusTarget
    const isActive = !wasActive
    setPending(true)
    setNotice(null)

    try {
      // B2: Gửi PUT chỉ chứa isActive. Chờ thành công rồi mới đổi công tắc.
      await categoryApi.updateStatus(id, isActive)
      if (!mounted.current) return
      // B3: map tạo mảng mới, chỉ đổi dòng có ID trùng. Sau đó tải lại bảng và báo kết quả.
      setRows(items => items.map(item => item.id === id ? { ...item, isActive } : item))
      setRevision(value => value + 1)
      setStatusTarget(null)
      setNotice({ ok: true, text: isActive ? 'Đã bật danh mục.' : 'Đã tắt danh mục.' })
    // B4: Giữ hộp thoại khi API lỗi, báo lỗi tại chỗ và mở lại thao tác.
    } catch (error) {
      if (mounted.current) showDialogError((error as Error).message)
    } finally {
      toggling.current = false
      if (mounted.current) setPending(false)
    }
  }

  const dialogFeedback = notice?.scope === 'dialog'
    ? <NoticeBanner notice={notice} onClose={() => setNotice(null)} />
    : null

  return (
    <main>
      <header>
        <h1>Danh mục bài viết</h1>
        {/* B2: Chỉ Admin thấy thao tác thêm, sửa và công tắc. User đọc trạng thái dạng chữ. */}
        {canManage && <button disabled={pending} onClick={() => { setNotice(null); setEditor({ category: null }) }}>
          Thêm danh mục
        </button>}
      </header>
      <section aria-label="Danh sách danh mục">
        <form className="search" onSubmit={applySearch}>
          {/* onChange cập nhật ô nhập. onSubmit mới chốt từ khóa để gọi Backend. */}
          <label htmlFor="search">Tìm danh mục</label>
          <input id="search" value={draft} onChange={event => setDraft(event.target.value)} placeholder="Nhập mã hoặc tên" />
          <button className="secondary">Tìm kiếm</button>
        </form>
        {notice && notice.scope !== 'dialog' && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}
        {loading && <p role="status">Đang tải danh mục…</p>}
        {listFailed && <button type="button" className="secondary"
          onClick={() => { setNotice(null); setRevision(value => value + 1) }}>Thử lại</button>}
        {/* Bảng đọc từ rows. Mỗi phần tử trở thành một hàng qua map. */}
        {!loading && !listFailed && <div className="table-scroll">
          <table>
            <thead><tr><th>Mã</th><th>Tên</th><th>Mô tả</th><th>Ngày tạo</th>{canManage && <th>Thao tác</th>}<th>Trạng thái</th></tr></thead>
            <tbody>{rows.length ? rows.map(category => <tr key={category.id}>
              <td className="code">{category.code}</td><td>{category.name}</td>
              <td>{category.description || '—'}</td>
              <td>{new Date(category.createdAt.endsWith('Z') ? category.createdAt : category.createdAt + 'Z').toLocaleString('vi-VN')}</td>
              {canManage && <td>
                <button className="secondary" disabled={pending} onClick={() => void openEdit(category.id)}>Sửa</button>
              </td>}
              <td>
                {/* onClick chỉ chọn dòng để mở xác nhận. PUT chạy khi bấm nút xác nhận. */}
                {canManage ? <button type="button" className="status-switch" role="switch"
                  aria-label={`Trạng thái ${category.name}`} aria-checked={category.isActive}
                  disabled={pending} onClick={() => { setNotice(null); setStatusTarget(category) }}>
                  <span className="status-switch-track" aria-hidden="true" />
                  {category.isActive ? 'Bật' : 'Tắt'}
                </button> : category.isActive ? 'Bật' : 'Tắt'}
              </td>
            </tr>) : <tr><td colSpan={canManage ? 6 : 5} className="empty">{search ? 'Không tìm thấy danh mục.' : 'Chưa có danh mục.'}</td></tr>}</tbody>
          </table>
        </div>}
      </section>
      <dialog ref={dialog} aria-labelledby={statusTarget ? 'confirm-status-title' : undefined}
        onCancel={event => { event.preventDefault(); closeDialog() }}>
        {canManage && editor && <CategoryForm category={editor.category} pending={pending} feedback={dialogFeedback} onValidationError={showDialogError}
          onCancel={closeDialog} onSave={save} />}
        {canManage && statusTarget && <>
          <h2 id="confirm-status-title">Xác nhận {statusTarget.isActive ? 'tắt' : 'bật'} danh mục</h2>
          <p>Bạn có chắc muốn {statusTarget.isActive ? 'tắt' : 'bật lại'} danh mục {statusTarget.name} không?</p>
          {dialogFeedback}
          <div className="actions">
            <button type="button" className="secondary" autoFocus disabled={pending} onClick={closeDialog}>Hủy</button>
            <button type="button" disabled={pending} onClick={() => void confirmStatus()}>
              {pending ? 'Đang lưu…' : statusTarget.isActive ? 'Xác nhận tắt' : 'Xác nhận bật'}
            </button>
          </div>
        </>}
      </dialog>
    </main>
  )
}
