import { useEffect, useRef, useState } from 'react'
import { TEN_VAI_TRO } from '../api'
import { storeToken } from '../authSession'
import { nap } from '../diaChi'
import { laVaiTro, TRANG_DAU } from '../dinhTuyen'
import { chuyenToChuc, layToChucCuaToi, type ThanhVienCuaToi } from './apiTaiKhoan'

/** Lưu token mới rồi nạp lại trang ở trang đầu theo vai: không giữ state của tổ chức trước. */
export function chuyenSangToChuc(res: { token: string; dangChon: { vaiTro: string } | null }) {
  storeToken(res.token)
  nap(res.dangChon && laVaiTro(res.dangChon.vaiTro) ? TRANG_DAU[res.dangChon.vaiTro] : '/bat-dau')
}

const Cham = () => <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: '#B98D4F', flex: 'none' }} /> // Đồng: chỉ điểm nhấn

/** Chỉ cần nút chuyển khi có nhiều tổ chức hoặc lời mời. */
export function BoChuyenToChuc({ token, dangChon }: { token: string; dangChon: { nguoiDungId: number; ten: string } }) {
  const [ds, setDs] = useState<ThanhVienCuaToi[] | null>(null)
  const [mo, setMo] = useState(false)
  const [loi, setLoi] = useState<string | null>(null)
  const goc = useRef<HTMLDivElement>(null)
  useEffect(() => { void layToChucCuaToi(token).then(setDs, () => setDs([])) }, [token])
  useEffect(() => {
    if (!mo) return undefined
    const dong = (e: MouseEvent) => { if (!goc.current?.contains(e.target as Node)) setMo(false) }
    const phim = (e: KeyboardEvent) => { if (e.key === 'Escape') setMo(false) }
    document.addEventListener('mousedown', dong); document.addEventListener('keydown', phim)
    return () => { document.removeEventListener('mousedown', dong); document.removeEventListener('keydown', phim) }
  }, [mo])

  const dungDuoc = (ds ?? []).filter((t) => t.trangThai === 'HOAT_DONG' || t.trangThai === 'CHO_DUYET' || t.trangThai === 'BI_KHOA')
  const loiMoi = (ds ?? []).filter((t) => t.trangThai === 'CHO_NHAN').length
  const chiMotToChuc = dungDuoc.length <= 1 && loiMoi === 0
  if (ds === null || chiMotToChuc) return null
  const ten = <span title={dangChon.ten} className="t-strong">Tổ chức</span>

  const chon = (t: ThanhVienCuaToi) => chuyenToChuc(token, t.nguoiDungId).then(chuyenSangToChuc, (e: Error) => setLoi(e.message))
  return (
    <div ref={goc} style={{ position: 'relative', minWidth: 0 }}>
      <button type="button" className="btn btn-ghost" aria-label={`${dangChon.ten} · Chuyển tổ chức`} aria-haspopup="menu" aria-expanded={mo} onClick={() => setMo(!mo)} style={{ gap: 8, maxWidth: '100%', minWidth: 0, color: 'inherit' }}>
        <Cham />{ten}<span aria-hidden="true">▾</span>
      </button>
      {mo ? (
        <ul role="menu" aria-label="Chuyển tổ chức" style={{ position: 'absolute', zIndex: 60, top: '100%', left: 0, margin: '4px 0 0', padding: 6, listStyle: 'none', minWidth: 260, maxWidth: 'min(320px, 90vw)', background: '#fff', border: '1px solid #dfe3e8', borderRadius: 8, boxShadow: '0 8px 24px rgba(20,24,29,.12)' }}>
          {dungDuoc.map((t) => {
            const dangDung = t.nguoiDungId === dangChon.nguoiDungId
            const khoa = t.trangThai === 'CHO_DUYET' || t.trangThai === 'BI_KHOA' || t.toChucBiKhoa
            const phu = t.trangThai === 'CHO_DUYET' ? 'Chờ chủ duyệt' : t.toChucBiKhoa || t.trangThai === 'BI_KHOA' ? 'Tạm khoá' : TEN_VAI_TRO[t.vaiTro] ?? t.vaiTro
            return (
              <li key={t.nguoiDungId} role="none">
                <button type="button" role="menuitem" disabled={khoa} aria-current={dangDung ? 'true' : undefined} onClick={() => (dangDung ? setMo(false) : void chon(t))}
                  style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8, padding: '10px 12px', border: 0, background: 'none', textAlign: 'left', cursor: khoa ? 'not-allowed' : 'pointer', opacity: khoa ? 0.5 : 1, font: 'inherit' }}>
                  {dangDung ? <Cham /> : <span style={{ width: 8, flex: 'none' }} />}
                  <span style={{ minWidth: 0 }}><span style={{ display: 'block', fontWeight: 500 }}>{t.tenToChuc ?? 'Quản trị nền tảng'}</span><small>{phu}</small></span>
                </button>
              </li>
            )
          })}
          <li role="none" style={{ borderTop: '1px solid #dfe3e8', marginTop: 4, paddingTop: 4 }}>
            {loiMoi ? <a role="menuitem" href="/bat-dau" style={{ display: 'block', padding: '10px 12px' }}>Lời mời ({loiMoi})</a> : null}
            <a role="menuitem" href="/bat-dau" style={{ display: 'block', padding: '10px 12px' }}>Nhập mã tham gia</a>
            <a role="menuitem" href="/bat-dau" style={{ display: 'block', padding: '10px 12px' }}>Tạo tổ chức mới</a>
          </li>
          {loi ? <li role="none"><p role="alert" style={{ padding: '4px 12px' }}>{loi}</p></li> : null}
        </ul>
      ) : null}
    </div>
  )
}
