import { useState } from 'react'
import type { FormEvent } from 'react'
import { sessionApi } from '../api/sessionApi'

interface Props {
  mode: 'login' | 'register' | 'admin'
  onSuccess: () => void | Promise<void>
}

/** Form nhận mode từ App để đăng nhập, đăng ký hoặc Admin tạo User. Hiển thị lỗi API ngay trên form. */
export function AccountPage({ mode, onSuccess }: Props) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const title = mode === 'login' ? 'Đăng nhập' : mode === 'register' ? 'Đăng ký' : 'Tạo tài khoản User'

  /** Khi gửi form, lấy thông tin nhập và chờ API tương ứng trước khi báo App. */
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    // B1: Chỉ gửi email và mật khẩu. Vai trò được quyết định ở Backend.
    const input = { email: email.trim(), password }
    try {
      if (mode === 'login') await sessionApi.login(input)
      else if (mode === 'register') await sessionApi.register(input)
      else await sessionApi.createUser(input)
      // B2: Khi thành công, xóa dữ liệu đã nhập và báo App cập nhật màn hình.
      setEmail('')
      setPassword('')
      await onSuccess()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setPending(false)
    }
  }

  return <form className="account-form" onSubmit={submit}>
    <h2>{title}</h2>
    <fieldset disabled={pending}>
      <label>Email<input type="email" required maxLength={256} value={email} autoComplete="username"
        onChange={event => setEmail(event.target.value)} /></label>
      <label>Mật khẩu<input type="password" required maxLength={128} value={password}
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        onChange={event => setPassword(event.target.value)} /></label>
    </fieldset>
    {mode !== 'login' && <p>Ít nhất 10 ký tự, có chữ hoa, chữ thường, số và ký tự đặc biệt.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <button disabled={pending}>{pending ? 'Đang xử lý…' : title}</button>
  </form>
}
