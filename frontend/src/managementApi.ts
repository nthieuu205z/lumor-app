import { taoLoiApi } from './api'

export async function managementRequest<T>(token: string | null, url: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
  const isForm = body instanceof FormData
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  const response = await fetch(url, { method, headers, body: body === undefined ? undefined : isForm ? body : JSON.stringify(body) })
  if (!response.ok) {
    const data = await response.json().catch(() => ({})) as { thongBao?: string; detail?: string }
    throw taoLoiApi(response.status, { ...data, thongBao: data.thongBao ?? data.detail }, 'Không thể hoàn thành thao tác. Vui lòng thử lại.', response.headers.get('Retry-After'))
  }
  if (response.status === 204 || response.headers.get('Content-Length') === '0') return undefined as T
  return response.json() as Promise<T>
}

export async function downloadManagementFile(token: string, url: string, filename: string) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error('Không thể tải tệp. Kiểm tra quyền truy cập và thử lại.')
  const objectUrl = URL.createObjectURL(await response.blob())
  const anchor = document.createElement('a')
  anchor.href = objectUrl
  anchor.download = filename
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

export type Tenant = { id: number; hoTen: string; ngaySinh: string; soDienThoai: string; soGiayToChe: string; soGiayTo?: string; queQuan: string; canhBao: string[] }
export type Service = { id: number; toaNhaId: number; ten: string; cachTinh: string; cheDoGia: string; donVi: string; laDien: boolean; dangSuDung: boolean }
export type Occupant = { id: number; nguoiThueId: number; hoTen: string; quanHe: string; tuNgay: string; denNgay: string | null }
export type Worker = { id: number; hoTen: string; soDienThoai: string }

/** GET /api/cong/thanh-toan: toà của người thuê và tổ chức đã bật payOS chưa (không còn số tài khoản; false = chưa thể thu). */
export type ThongTinThanhToanCong = { toaNhaId: number; tenToaNha: string; payosBat: boolean }
export const fetchThanhToanCong = (token: string) => managementRequest<ThongTinThanhToanCong>(token, '/api/cong/thanh-toan')

export type KenhLienHe = 'GOI' | 'ZALO' | 'GAP'
export type GhiChuLienHe = { id: number; kenh: KenhLienHe; noiDung: string; nguoiTao: string; taoLuc: string }
export const fetchGhiChuLienHe = (token: string, nguoiThueId: number) => managementRequest<GhiChuLienHe[]>(token, `/api/nguoi-thue/${nguoiThueId}/ghi-chu`)
export const themGhiChuLienHe = (token: string, nguoiThueId: number, noiDung: string, kenh: KenhLienHe) =>
  managementRequest<GhiChuLienHe>(token, `/api/nguoi-thue/${nguoiThueId}/ghi-chu`, 'POST', { noiDung, kenh })

// payOS (spec 2026-12-12). Hợp đồng API do backend P1/P2 chốt; xem phần giả định trong báo cáo lô P3.
export type TrangThaiYeuCauPayos = 'CHO' | 'DA_NHAN' | 'DA_NHAN_MOT_PHAN' | 'HET_HAN' | 'HUY' | 'CAN_XU_LY'
/** POST tạo/dùng lại yêu cầu. `qrCode` là chuỗi EMV; số tiền là chuỗi thập phân như mọi API tiền khác. */
export type YeuCauPayos = { id: number; trangThai: TrangThaiYeuCauPayos; soTien: string; qrCode: string; checkoutUrl: string | null; hetHanLuc: string; tenTkNhan?: string | null; cuoi4TkNhan?: string | null; giaLap?: boolean; orderCode?: number; /** Số hoá đơn (tháng) QR trả; thiếu = 1. */ soHoaDon?: number }
export type KetQuaTaoQrCoc = YeuCauPayos | { trangThai: 'DA_COC'; id: null; soTien: string; qrCode: null; checkoutUrl: null; hetHanLuc: null }
export type TinhTrangYeuCauPayos = { trangThai: TrangThaiYeuCauPayos; soTien: string; daNhan: string; hoaDonTrangThai: string; conNo: string; hetHanLuc: string }
export const taoYeuCauPayosCong = (token: string, hoaDonId: number) => managementRequest<YeuCauPayos>(token, `/api/cong/hoa-don/${hoaDonId}/payos`, 'POST')
/** Một QR trả gộp nhiều hoá đơn còn nợ của cùng hợp đồng; số tiền do server tính. */
export const taoYeuCauPayosGopCong = (token: string, hoaDonIds: number[]) => managementRequest<YeuCauPayos>(token, '/api/cong/payos/gop', 'POST', { hoaDonIds })
export const taoYeuCauPayosGopNhanVien = (token: string, toaNhaId: number, hoaDonIds: number[]) => managementRequest<YeuCauPayos>(token, `/api/toa-nha/${toaNhaId}/payos/gop`, 'POST', { hoaDonIds })
export const fetchYeuCauPayos = (token: string, id: number) => managementRequest<TinhTrangYeuCauPayos>(token, `/api/payos/yeu-cau/${id}`)

export type CauHinhPayos = {
  daCauHinh: boolean; cuoi4Client: string | null; cuoi4Api: string | null; cuoi4Checksum: string | null
  tenTkNhan: string | null; cuoi4TkNhan: string | null; kiemTraLuc: string | null; webhookXacNhanLuc: string | null; mayChuSanSang: boolean
  /** Tuỳ chọn: URL webhook đầy đủ để Chủ tự khai ở my.payos.vn khi kiểm tra tự động không xác nhận được. */
  webhookUrl?: string | null
}
export const fetchCauHinhPayos = (token: string) => managementRequest<CauHinhPayos>(token, '/api/payos/cau-hinh')
export const luuCauHinhPayos = (token: string, khoa: { clientId: string; apiKey: string; checksumKey: string }) => managementRequest<unknown>(token, '/api/payos/cau-hinh', 'PUT', khoa)
export const kiemTraCauHinhPayos = (token: string) => managementRequest<unknown>(token, '/api/payos/cau-hinh/kiem-tra', 'POST')
export const xoaCauHinhPayos = (token: string) => managementRequest<void>(token, '/api/payos/cau-hinh', 'DELETE')
