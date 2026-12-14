import type { MouseEvent, ReactNode } from 'react'
import KhungWeb from './KhungWeb'
import { NhaCungCapDuLieu, thanhPho, useTaiDuLieuCongKhai } from './dungChung'
import './congKhai.css'

/** Một lần tải danh mục cho danh sách, chi tiết và các lối tắt. */
export default function CongKhaiKhung({ trangDau, duongDan, hopCat, onClick, children }: {
  hopCat?: string
  trangDau: string | null
  duongDan: string
  onClick: (e: MouseEvent<HTMLElement>) => void
  children: ReactNode
}) {
  const du = useTaiDuLieuCongKhai(hopCat)
  const timPhong = (boLoc: Record<string, string> = {}) => `/tim-phong?${new URLSearchParams({ ...boLoc, ...(hopCat ? { hopCat } : {}) })}`
  const cacThanhPho = [...new Set(du.toa.map((t) => thanhPho(t.diaChi)))].filter(Boolean)
  const chiTiet = duongDan.startsWith('/phong-trong/')
  const loiTat = du.toa.length ? <nav className="wrap room-jumps" aria-label="Tìm phòng theo thành phố hoặc toà nhà">
    {cacThanhPho.length ? <div><h2>Thành phố</h2><ul>{cacThanhPho.map((tp) => <li key={tp}><a href={timPhong({ tp })}>{tp}</a></li>)}</ul></div> : null}
    <div><h2>Toà nhà</h2><ul>{du.toa.map((t) => <li key={t.id}><a href={timPhong({ toa: String(t.id) })}>{t.ten}</a></li>)}</ul></div>
  </nav> : null
  return <KhungWeb onClick={onClick} vaoApp={trangDau} className={`lumor-rooms${chiTiet ? ' room-detail-active' : ''}`} extra={loiTat}>
    {hopCat && <div className="khung" style={{ paddingTop: 16 }}>Hộp cát {hopCat.split('-').at(-1)} · <a className="lk" href="/tim-phong">Đổi hộp cát</a></div>}
    {du.hopCats.length > 0 ? <section className="khung trang">
      <h1 className="tc2">Chọn hộp cát để tìm phòng</h1>
      <p>Chọn đúng số hộp cát của tài khoản quản lý để họ nhận được lịch xem phòng.</p>
      <ul>{du.hopCats.map((ma) => <li key={ma}><a className="lk" href={`/tim-phong?${new URLSearchParams({ hopCat: ma })}`}>Hộp cát {ma.split('-').at(-1)}</a></li>)}</ul>
    </section> : <NhaCungCapDuLieu value={du}>{children}</NhaCungCapDuLieu>}
  </KhungWeb>
}
