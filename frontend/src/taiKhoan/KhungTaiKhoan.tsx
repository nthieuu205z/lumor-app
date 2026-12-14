import { useState, type MouseEvent, type ReactNode } from 'react'
import '../congKhai/landing.css'

export type TrangTaiKhoanProps = { onClick: (e: MouseEvent<HTMLElement>) => void }

/** Khung hai cột của đăng ký / đăng nhập / xác thực / quên mật khẩu (docs/design/ardo-landing/prototype/dang-ky.html). */
export function KhungTaiKhoan({ onClick, nav, phai, children }: TrangTaiKhoanProps & { nav: ReactNode; phai: ReactNode; children: ReactNode }) {
  return (
    <div className="ardo" onClick={onClick}>
      <div className="tk">
        <header className="tk-dau">
            <a className="logo" href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="" width={115} height={26} /></a>
            <nav aria-label="Tài khoản">{nav}</nav>
          </header>
        <main className="tk-trai">{children}
        </main>
        <aside className="tk-phai">
          <div className="tk-sau">{phai}</div>
        </aside>
      </div>
    </div>
  )
}

export const LinkTimPhong = ({ chu }: { chu: string }) => <a className="lk" href="/tim-phong">{chu}</a>

/** Ô mật khẩu có nút hiện/ẩn. */
export function OMatKhau({ id, nhan, value, onChange, autoComplete, gyId, gy }: { id: string; nhan: string; value: string; onChange: (v: string) => void; autoComplete: string; gyId?: string; gy?: string }) {
  const [hien, setHien] = useState(false)
  return (
    <div className="o">
      <label htmlFor={id}>{nhan}</label>
      <div style={{ display: 'flex', gap: 8 }}>
        <input id={id} type={hien ? 'text' : 'password'} autoComplete={autoComplete} minLength={8} maxLength={128} required value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={gyId} />
        <button type="button" className="lk" aria-pressed={hien} onClick={() => setHien(!hien)} style={{ border: 0, background: 'none', cursor: 'pointer', flex: 'none' }}>{hien ? 'Ẩn' : 'Hiện'}</button>
      </div>
      {gy ? <p className="nho" id={gyId}>{gy}</p> : null}
    </div>
  )
}
