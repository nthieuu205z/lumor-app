import { useState, type MouseEvent, type ReactNode } from 'react'
import KhungWeb, { MuiTenWeb } from '../congKhai/KhungWeb'

export type TrangTaiKhoanProps = { onClick: (e: MouseEvent<HTMLElement>) => void }

type Props = TrangTaiKhoanProps & {
  tieuDe: string
  moTa?: ReactNode
  buoc?: 1 | 2 | 3
  quayLai?: { href: string; nhan: string }
  vaoApp?: string | null
  children: ReactNode
}

export function KhungTaiKhoan({ onClick, tieuDe, moTa, buoc, quayLai, vaoApp, children }: Props) {
  return <KhungWeb onClick={onClick} vaoApp={vaoApp}>
    <section className="wrap page">
      <a className="crumb switch-link" href={quayLai?.href ?? '/'}><MuiTenWeb />{quayLai?.nhan ?? 'Về trang chủ'}</a>
      <div className="auth-grid">
        <div className="auth-copy">
          <h1 id="auth-title">{tieuDe}</h1>
          {moTa ? <p className="lede">{moTa}</p> : null}
          {buoc ? <div className="phase" role="img" aria-label={`Bước ${buoc} trên 3`}>
            {[1, 2, 3].map((i) => <span key={i} className={i <= buoc ? 'on' : undefined} />)}
          </div> : null}
        </div>
        <div className="form-panel">{children}</div>
      </div>
    </section>
  </KhungWeb>
}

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
