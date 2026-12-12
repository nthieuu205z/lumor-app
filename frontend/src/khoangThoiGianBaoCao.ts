/** Tiện ích thuần tính khoảng thời gian báo cáo (theo tháng, năm, toàn bộ lịch sử, hoặc từ–đến ngày). */

import { bayGio } from './dongHo'

/** Ngày hiện tại theo múi giờ vận hành Việt Nam (`YYYY-MM-DD`). */
export function ngayKinhDoanhHienTai(): string {
  const phanNgay = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(bayGio())
  const lay = (type: string) => phanNgay.find((part) => part.type === type)?.value ?? ''
  return `${lay('year')}-${lay('month')}-${lay('day')}`
}

/** Chuyển `Date` cục bộ sang chuỗi `YYYY-MM-DD`. */
export function layNgayDinhDang(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Ngày đầu tháng (`YYYY-MM-01`) lùi `lui` tháng tính từ ngày ISO `iso`. */
export function dauThangLui(iso: string, lui: number): string {
  const t = Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1 - lui
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}-01`
}

/** Trả về `[tuNgay, denNgay]` trọn tháng (`thang = 1..12`) hoặc trọn cả năm (`thang = null`). */
export function khoangCuaThang(nam: number, thang: number | null): { tuNgay: string; denNgay: string } {
  if (thang === null) {
    return { tuNgay: `${nam}-01-01`, denNgay: `${nam}-12-31` }
  }
  const m = Math.max(1, Math.min(12, thang))
  const ngayCuoi = new Date(Date.UTC(nam, m, 0)).getUTCDate()
  const thangHaiChuSo = String(m).padStart(2, '0')
  return {
    tuNgay: `${nam}-${thangHaiChuSo}-01`,
    denNgay: `${nam}-${thangHaiChuSo}-${String(ngayCuoi).padStart(2, '0')}`,
  }
}

/** Danh sách năm giảm dần để chọn nhanh, bảo đảm tối thiểu 5 năm gần đây và phủ năm dữ liệu sớm nhất. */
export function danhSachNamChon(namHienTai: number, namSomNhat?: number | null): number[] {
  const namDau = Math.min(namSomNhat ?? namHienTai - 4, namHienTai - 4)
  const kq: number[] = []
  for (let y = namHienTai; y >= namDau; y--) kq.push(y)
  return kq
}

/** Nhận diện `[tuNgay, denNgay]` có khớp trọn một tháng hoặc trọn cả năm hay không. */
export function phanTichThangNam(tuNgay: string, denNgay: string): { nam: number; thang: number | null } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tuNgay) || !/^\d{4}-\d{2}-\d{2}$/.test(denNgay)) return null
  const nam = Number(tuNgay.slice(0, 4))
  if (tuNgay === `${nam}-01-01` && denNgay === `${nam}-12-31`) {
    return { nam, thang: null }
  }
  const thang = Number(tuNgay.slice(5, 7))
  const khop = khoangCuaThang(nam, thang)
  if (tuNgay === khop.tuNgay && denNgay === khop.denNgay) {
    return { nam, thang }
  }
  return null
}

/** Mô tả ngắn gọn phạm vi thời gian để ghép câu giải thích ("trong tháng 08/2026", "trong năm 2025", "trong kỳ đã chọn"). */
export function nhanKhoangMoTa(tuNgay: string, denNgay: string): string {
  const pt = phanTichThangNam(tuNgay, denNgay)
  if (pt) {
    if (pt.thang === null) return `trong năm ${pt.nam}`
    return `trong tháng ${String(pt.thang).padStart(2, '0')}/${pt.nam}`
  }
  if (tuNgay.slice(0, 7) === denNgay.slice(0, 7)) {
    return `trong tháng ${tuNgay.slice(5, 7)}/${tuNgay.slice(0, 4)}`
  }
  return 'trong kỳ đã chọn'
}
