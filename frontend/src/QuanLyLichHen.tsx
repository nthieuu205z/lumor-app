import { useEffect, useMemo, useState } from 'react'
import { bayGio } from './dongHo'
import {
  capNhatTrangThaiLichHen,
  fetchPublicLichHen,
  type LichHenXemPhong,
} from './api'
import { Button } from './design/core/Button'
import { Icon } from './design/core/Icon'
import { StatusTag } from './design/core/StatusTag'
import { EmptyState } from './design/feedback/EmptyState'
import { DauTrang } from './design/layout/DauTrang'
import { chuanHoaTimKiem } from './design/table/bangDuLieu'
import { Feedback } from './ManagementShared'
import { useToaDangChon } from './toaDangChon'
import './QuanLyLichHen.css'

type Props = {
  token: string
  mobile?: boolean
}

const TRANG_THAI_MAPPING: Record<string, { nhan: string; tone: 'waiting' | 'done' | 'urgent' | 'neutral' | 'closed' }> = {
  CHO_XAC_NHAN: { nhan: 'Chờ xác nhận', tone: 'urgent' },
  DA_XAC_NHAN: { nhan: 'Đã xác nhận', tone: 'waiting' },
  DA_XEM: { nhan: 'Đã xem phòng', tone: 'done' },
  HUY: { nhan: 'Đã huỷ', tone: 'closed' },
}
const LOC = ['TAT_CA', 'CHO_XAC_NHAN', 'DA_XAC_NHAN', 'DA_XEM', 'HUY']
const pad = (n: number) => String(n).padStart(2, '0')

function dinhDangThoiGian(isoStr: string | null | undefined): string {
  if (!isoStr) return '—'
  const d = new Date(isoStr)
  if (isNaN(d.getTime())) return isoStr
  return `${pad(d.getHours())}:${pad(d.getMinutes())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

const gio = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? iso : `${pad(d.getHours())}:${pad(d.getMinutes())}` }
const ngayKhoa = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const khoaCuaLich = (iso: string) => { const d = new Date(iso); return isNaN(d.getTime()) ? 'khac' : ngayKhoa(d) }


function nhanNgay(khoa: string): string {
  const [y, m, d] = khoa.split('-')
  if (!d) return 'Chưa rõ ngày'
  const mai = bayGio(); mai.setDate(mai.getDate() + 1)
  const ngay = `${d}/${m}/${y}`
  if (khoa === ngayKhoa(bayGio())) return `Hôm nay · ${ngay}`
  if (khoa === ngayKhoa(mai)) return `Ngày mai · ${ngay}`
  return ngay
}

export default function QuanLyLichHen({ token }: Props) {
  const [danhSachLichHen, setDanhSachLichHen] = useState<LichHenXemPhong[]>([])
  const [dangTai, setDangTai] = useState(true)
  const [loi, setLoi] = useState<string | null>(null)
  const [thongBao, setThongBao] = useState<string | null>(null)

  const locToaNhaId = useToaDangChon().toaNhaId // toà của khung; null = tất cả
  const [locTrangThai, setLocTrangThai] = useState<string>('TAT_CA')
  const [tuKhoa, setTuKhoa] = useState('')
  const tim = chuanHoaTimKiem(tuKhoa).replace(/\s+/g, ' ')

  async function taiDuLieu() {
    setDangTai(true)
    setLoi(null)
    try {
      setDanhSachLichHen(await fetchPublicLichHen(token, locToaNhaId ?? undefined))
    } catch (err: unknown) {
      setLoi(err instanceof Error ? err.message : 'Không thể tải danh sách lịch hẹn xem phòng.')
    } finally {
      setDangTai(false)
    }
  }

  useEffect(() => {
    taiDuLieu()
  }, [locToaNhaId])

  async function xuLyDoiTrangThai(id: number, trangThaiMoi: string) {
    try {
      await capNhatTrangThaiLichHen(token, id, trangThaiMoi)
      setLoi(null)
      setThongBao('Đã cập nhật trạng thái lịch hẹn.')
      setDanhSachLichHen((prev) =>
        prev.map((lh) => (lh.id === id ? { ...lh, trangThai: trangThaiMoi } : lh))
      )
      setTimeout(() => setThongBao(null), 3500)
    } catch (err: unknown) {
      setLoi(err instanceof Error ? err.message : 'Cập nhật trạng thái thất bại.')
    }
  }

  const soChoXacNhan = danhSachLichHen.filter((lh) => lh.trangThai === 'CHO_XAC_NHAN').length
  const dem = (tt: string) => (tt === 'TAT_CA' ? danhSachLichHen.length : danhSachLichHen.filter((lh) => lh.trangThai === tt).length)

  // Hôm nay + sắp tới xếp tăng dần (việc cần làm trước); ngày đã qua xếp giảm dần phía sau.
  const nhomTheoNgay = useMemo(() => {
    const homNay = ngayKhoa(bayGio())
    const map = new Map<string, LichHenXemPhong[]>()
    const soTim = /^[\d\s().+-]+$/.test(tim) ? tim.replace(/\D/g, '') : ''
    for (const lh of danhSachLichHen) {
      if (locTrangThai !== 'TAT_CA' && lh.trangThai !== locTrangThai) continue
      if (tim && !chuanHoaTimKiem(lh.hoTen).replace(/\s+/g, ' ').includes(tim)
        && !(soTim && lh.soDienThoai.replace(/\D/g, '').includes(soTim))) continue
      const k = khoaCuaLich(lh.thoiGianHen)
      map.set(k, [...(map.get(k) ?? []), lh])
    }
    const khoa = [...map.keys()]
    const sapToi = khoa.filter((k) => k >= homNay).sort()
    const daQua = khoa.filter((k) => k < homNay).sort().reverse()
    return [...sapToi, ...daQua].map((k) => ({ khoa: k, ds: map.get(k)!.sort((a, b) => a.thoiGianHen.localeCompare(b.thoiGianHen)) }))
  }, [danhSachLichHen, locTrangThai, tim])

  return (
    <section className="lh-trang" aria-label="Lịch xem phòng">
      <DauTrang
        tieuDe="Lịch xem phòng"
        phu={`${soChoXacNhan} lịch cần gọi xác nhận · ${danhSachLichHen.length} lịch hẹn`}
        hanhDong={<Button variant="secondary" onClick={() => taiDuLieu()}><Icon name="history" />Làm mới</Button>}
      />

      <Feedback error={!dangTai && danhSachLichHen.length ? loi : null} success={thongBao} />

      {dangTai ? <EmptyState kind="loading" title="Đang tải danh sách lịch hẹn" />
        : loi && !danhSachLichHen.length ? <EmptyState kind="error" title={loi} actionLabel="Tải lại" onAction={() => taiDuLieu()} />
          : (
            <div className="lh-noi-dung">
              <label className="input-wrap lh-tim">
                <span className="sr-only">Tìm lịch hẹn theo tên hoặc số điện thoại</span>
                <Icon name="search" />
                <input className="input" type="search" placeholder="Tìm tên hoặc số điện thoại…" value={tuKhoa} onChange={(e) => setTuKhoa(e.target.value)} />
              </label>
              <div className="lh-loc" role="group" aria-label="Lọc theo trạng thái">
                {LOC.map((tt) => (
                  <button key={tt} type="button" className="chip" aria-pressed={locTrangThai === tt} onClick={() => setLocTrangThai(tt)}>
                    {tt === 'TAT_CA' ? 'Tất cả' : TRANG_THAI_MAPPING[tt].nhan}<span className="n">{dem(tt)}</span>
                  </button>
                ))}
              </div>

              <div>{nhomTheoNgay.length === 0 ? (
                <EmptyState
                  kind={tim || danhSachLichHen.length ? 'filtered' : 'first'}
                  title={tim ? 'Không tìm thấy lịch hẹn phù hợp.' : danhSachLichHen.length ? 'Không có lịch hẹn ở trạng thái này.' : 'Chưa có lịch hẹn xem phòng nào.'}
                  body={tim ? 'Thử tên, số điện thoại khác hoặc đổi bộ lọc trạng thái.' : danhSachLichHen.length ? undefined : 'Khi khách đặt lịch xem phòng ở trang Khám phá, lịch hẹn sẽ hiện ở đây.'}
                  actionLabel={tim ? 'Xoá tìm kiếm' : danhSachLichHen.length ? 'Xem tất cả lịch hẹn' : undefined}
                  onAction={() => tim ? setTuKhoa('') : setLocTrangThai('TAT_CA')}
                />
              ) : nhomTheoNgay.map(({ khoa, ds }) => (
                <section key={khoa} className="lh-ngay" aria-labelledby={`lh-ngay-${khoa}`}>
                  <h2 id={`lh-ngay-${khoa}`} className="h3">{nhanNgay(khoa)} <span className="t-meta">· {ds.length} lịch</span></h2>
                  {ds.map((lh) => {
                    const tt = TRANG_THAI_MAPPING[lh.trangThai] || { nhan: lh.trangThai, tone: 'neutral' as const }
                    return (
                      <article key={lh.id} data-testid={`lich-hen-item-${lh.id}`} className="lh-hang">
                        <time className="lh-gio" dateTime={lh.thoiGianHen}>{gio(lh.thoiGianHen)}</time>
                        <div className="lh-khach">
                          <div className="row-wrap lh-tieu-de">
                            <strong>{lh.hoTen}</strong>
                            <StatusTag tone={tt.tone}>{tt.nhan}</StatusTag>
                          </div>
                          <div className="lh-phong">Phòng {lh.soPhong} · {lh.tenToaNha}</div>
                          <div className="row-wrap t-sm lh-lien-he">
                            <a href={`tel:${lh.soDienThoai}`}><Icon name="phone" size="sm" />{lh.soDienThoai}</a>
                            {lh.email && <span>{lh.email}</span>}
                          </div>
                          {lh.ghiChu && <p className="t-sm lh-ghi-chu">Ghi chú của khách: “{lh.ghiChu}”</p>}
                          <p className="t-meta">Đặt lúc {dinhDangThoiGian(lh.taoLuc)}</p>
                        </div>
                        <div className="row-wrap lh-thao-tac">
                          {lh.trangThai === 'CHO_XAC_NHAN' && <Button variant="secondary" size="sm" onClick={() => xuLyDoiTrangThai(lh.id, 'DA_XAC_NHAN')}><Icon name="phone" />Đã gọi xác nhận</Button>}
                          {lh.trangThai === 'DA_XAC_NHAN' && <Button variant="secondary" size="sm" onClick={() => xuLyDoiTrangThai(lh.id, 'DA_XEM')}><Icon name="check" />Khách đã xem phòng</Button>}
                          {lh.trangThai !== 'HUY' && lh.trangThai !== 'DA_XEM' && <Button variant="text" size="sm" onClick={() => xuLyDoiTrangThai(lh.id, 'HUY')}>Huỷ lịch hẹn</Button>}
                          {lh.trangThai === 'HUY' && <Button variant="secondary" size="sm" onClick={() => xuLyDoiTrangThai(lh.id, 'CHO_XAC_NHAN')}>Khôi phục lại</Button>}
                        </div>
                      </article>
                    )
                  })}
                </section>
              ))}
              </div>
            </div>
          )}
    </section>
  )
}
