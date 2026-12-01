import { useEffect, useState } from 'react'
import { ApiError, sessionApi } from './api/sessionApi'
import type { Account } from './api/sessionApi'
import { AccountPage } from './pages/AccountPage'
import { CategoryPage } from './pages/CategoryPage'

/** main.tsx render App để kiểm tra phiên và quyết định hiển thị form hay trang danh mục. */
export function App() {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [register, setRegister] = useState(false)
  const [adminForm, setAdminForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [signingOut, setSigningOut] = useState(false)

  // Khi refresh, đọc phiên qua cookie. 401 ở đây nghĩa là chưa đăng nhập.
  useEffect(() => {
    const controller = new AbortController()
    sessionApi.session(controller.signal)
      .then(result => { if (!controller.signal.aborted) setAccount(result) })
      .catch(failure => {
        if (!controller.signal.aborted && !(failure instanceof ApiError && failure.status === 401))
          setError((failure as Error).message)
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  // Các request bảo vệ có thể báo phiên hết hạn khi người dùng đang thao tác.
  useEffect(() => {
    /** API client phát sự kiện 401. Quay về màn hình đăng nhập. */
    function expire() {
      setAccount(null)
      setAdminForm(false)
      setNotice('')
      setError('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
    }
    window.addEventListener('session-expired', expire)
    return () => window.removeEventListener('session-expired', expire)
  }, [])

  /** Sau login, gọi GET session để lấy tài khoản và quyền từ cookie vừa cấp. */
  async function signedIn() {
    setAccount(await sessionApi.session())
    setError('')
    setNotice('')
  }

  /** Khi bấm Đăng xuất, chờ Backend thu hồi phiên rồi xóa state trên trang. */
  async function signOut() {
    setSigningOut(true)
    setError('')
    try {
      await sessionApi.logout()
      setAccount(null)
      setAdminForm(false)
      setNotice('')
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setSigningOut(false)
    }
  }

  if (loading) return <main><p role="status">Đang kiểm tra phiên…</p></main>

  return <>
    <div className="account-bar">
      {account && <><span>{account.email}</span>
        {/* B3: Chỉ mở form tạo User cho Admin. API vẫn kiểm tra role ở backend. */}
        {account.isAdmin && <button className="secondary" onClick={() => { setNotice(''); setAdminForm(!adminForm) }}>
          {adminForm ? 'Danh mục' : 'Tạo tài khoản'}
        </button>}
        <button className="secondary" disabled={signingOut} onClick={() => void signOut()}>Đăng xuất</button>
      </>}
    </div>
    {account && !adminForm ? <>
      {error && <p className="error account-message" role="alert">{error}</p>}
      <CategoryPage canManage={account.isAdmin} />
    </> : <main className="account-panel">
      {notice && <p className="notice" role="status">{notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {account ? <AccountPage mode="admin" onSuccess={() => setNotice('Đã tạo tài khoản User.')} /> :
        <>
          <AccountPage key={register ? 'register' : 'login'} mode={register ? 'register' : 'login'}
            onSuccess={register ? () => { setRegister(false); setNotice('Đã đăng ký. Bạn có thể đăng nhập.') } : signedIn} />
          <button type="button" className="secondary" onClick={() => { setRegister(!register); setNotice(''); setError('') }}>
            {register ? 'Về đăng nhập' : 'Tạo tài khoản'}
          </button>
        </>}
    </main>}
  </>
}
