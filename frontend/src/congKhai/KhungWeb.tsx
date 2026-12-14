import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import './landing.css'

const KHOA_GIAO_DIEN = 'ma.theme'
const CACH_HOAT_DONG = '/#cach-hoat-dong'

export const MuiTenWeb = () => <svg className="arrow" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M3 9h11m-4-4 4 4-4 4" /></svg>

function DoiGiaoDien() {
  const [toi, setToi] = useState(() => {
    try {
      const daLuu = localStorage.getItem(KHOA_GIAO_DIEN)
      if (daLuu === 'light' || daLuu === 'dark') return daLuu === 'dark'
    } catch { /* Storage có thể bị chặn. */ }
    const hienTai = document.documentElement.dataset.theme
    return hienTai ? hienTai === 'dark' : !!window.matchMedia?.('(prefers-color-scheme: dark)').matches
  })
  useLayoutEffect(() => { document.documentElement.dataset.theme = toi ? 'dark' : 'light' }, [toi])
  return <button className="icon-button" type="button" aria-label="Giao diện tối" aria-pressed={toi} title="Đổi giao diện sáng/tối" onClick={() => {
    setToi(!toi)
    try { localStorage.setItem(KHOA_GIAO_DIEN, toi ? 'light' : 'dark') } catch { /* Vẫn đổi trong phiên này. */ }
  }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M20.4 15A8.7 8.7 0 0 1 9 3.6 8.8 8.8 0 1 0 20.4 15Z" /></svg></button>
}

type Props = {
  onClick?: (e: MouseEvent<HTMLElement>) => void
  vaoApp?: string | null
  className?: string
  children: ReactNode
  extra?: ReactNode
}

export default function KhungWeb({ onClick, vaoApp, className, children, extra }: Props) {
  const header = useRef<HTMLElement>(null)
  const menu = useRef<HTMLDialogElement>(null)
  const nutMenu = useRef<HTMLButtonElement>(null)
  const [moMenu, setMoMenu] = useState(false)
  const path = window.location.pathname
  const timPhong = path === '/tim-phong' || path.startsWith('/phong-trong/')
  const taiKhoan = vaoApp ?? '/dang-nhap'
  const nhan = vaoApp ? 'Vào trang của tôi' : 'Đăng nhập'
  const loiTat = <><a href={CACH_HOAT_DONG}>Cách hoạt động</a><a href="/tim-phong" aria-current={timPhong ? 'page' : undefined}>Tìm phòng</a></>

  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 781px)')
    const dong = (e: MediaQueryListEvent) => { if (e.matches) menu.current?.close() }
    mq?.addEventListener?.('change', dong)
    return () => mq?.removeEventListener?.('change', dong)
  }, [])

  useEffect(() => {
    if (menu.current?.open) menu.current.close()
    const neo = path === '/' && document.getElementById(window.location.hash.slice(1))
    if (neo) neo.scrollIntoView?.()
    else if (window.scrollY) window.scrollTo(0, 0)
  }, [path])

  useLayoutEffect(() => {
    if (className !== 'lumor-landing') return
    const capNhat = () => header.current?.toggleAttribute('data-scrolled', window.scrollY > 8)
    capNhat()
    window.addEventListener('scroll', capNhat, { passive: true })
    return () => window.removeEventListener('scroll', capNhat)
  }, [className])

  return <div className={`lumor-web${className ? ` ${className}` : ''}`} onClick={onClick}>
    <a className="skip pill" href="#noi-dung">Đến nội dung chính</a>
    <header className="site-header" ref={header}>
      <div className="wrap bar">
        <a className="brand" href="/" aria-label="Lumor, về trang chủ"><img src="/brand/lumor-logo-nho.svg" alt="Lumor" width={115} height={26} /><img src="/brand/lumor-trang.svg" alt="" width={115} height={26} /></a>
        <nav className="desktop-nav" aria-label="Điều hướng chính">{loiTat}</nav>
        <div className="bar-end">
          <a className="desktop-login dau-cong" href={taiKhoan}>{nhan}</a>
          <DoiGiaoDien />
          <button className="pill soft menu-button" type="button" ref={nutMenu} aria-expanded={moMenu} aria-controls="menu-web" onClick={() => { menu.current?.showModal(); setMoMenu(true) }}>Menu</button>
        </div>
      </div>
    </header>
    <dialog className="menu-web" id="menu-web" ref={menu} aria-labelledby="menu-title" onClose={() => { setMoMenu(false); nutMenu.current?.focus() }} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) menu.current?.close() }}>
      <div className="menu-top"><h2 id="menu-title">Lumor</h2><button type="button" className="pill soft" onClick={() => menu.current?.close()} autoFocus>Đóng</button></div>
      <nav aria-label="Điều hướng trên điện thoại">{loiTat}<a href="/tham-gia">Có mã mời</a><a href={taiKhoan}>{nhan}</a></nav>
    </dialog>
    <main id="noi-dung" tabIndex={-1}>{children}</main>
    {extra}
    <footer className="wrap site-footer"><div><a href="/">Lumor</a><p>Quản lý nhà cho thuê.</p></div><nav aria-label="Lối tắt cuối trang">{loiTat}<a href="/tham-gia">Có mã mời</a><a href={taiKhoan}>{nhan}</a></nav></footer>
  </div>
}
