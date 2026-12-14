import type { MouseEvent, ReactNode } from 'react'
import KhungWeb from './KhungWeb'
import { NhaCungCapDuLieu, thanhPho, useTaiDuLieuCongKhai } from './dungChung'
import './congKhai.css'

/** Một lần tải danh mục cho danh sách, chi tiết và các lối tắt. */
export default function CongKhaiKhung({ trangDau, duongDan, onClick, children }: {
  trangDau: string | null
  duongDan: string
  onClick: (e: MouseEvent<HTMLElement>) => void
  children: ReactNode
}) {
  const du = useTaiDuLieuCongKhai()
  const cacThanhPho = [...new Set(du.toa.map((t) => thanhPho(t.diaChi)))].filter(Boolean)
  const chiTiet = duongDan.startsWith('/phong-trong/')
  const loiTat = du.toa.length ? <nav className="wrap room-jumps" aria-label="Tìm phòng theo thành phố hoặc toà nhà">
    {cacThanhPho.length ? <div><h2>Thành phố</h2><ul>{cacThanhPho.map((tp) => <li key={tp}><a href={`/tim-phong?tp=${encodeURIComponent(tp)}`}>{tp}</a></li>)}</ul></div> : null}
    <div><h2>Toà nhà</h2><ul>{du.toa.map((t) => <li key={t.id}><a href={`/tim-phong?toa=${t.id}`}>{t.ten}</a></li>)}</ul></div>
  </nav> : null
  return <KhungWeb onClick={onClick} vaoApp={trangDau} className={`lumor-rooms${chiTiet ? ' room-detail-active' : ''}`} extra={loiTat}>
    <NhaCungCapDuLieu value={du}>{children}</NhaCungCapDuLieu>
  </KhungWeb>
}
