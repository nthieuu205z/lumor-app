import { laVaiTro, TRANG_DAU } from '../dinhTuyen'
import type { DangChon } from '../api'

const KHOA_MA = 'ardo.maThamGia'

/** Đọc `ma` trong `#ma=…` rồi xoá hash khỏi URL ngay (mã một lần không nằm lại trong lịch sử/thanh địa chỉ). */
export function docMaTuHash(): string | null {
  const { hash, pathname, search } = window.location
  if (!hash) return null
  window.history.replaceState(window.history.state, '', pathname + search)
  return new URLSearchParams(hash.slice(1)).get('ma')
}

/** Gõ thường, thiếu gạch, thừa khoảng trắng đều được: về dạng XXXXX-XXXXX. */
export function chuanHoaMa(v: string): string {
  const r = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
  return r.length > 5 ? `${r.slice(0, 5)}-${r.slice(5)}` : r
}

const KHOA_EMAIL_MOI = 'ardo.emailThamGia'
export const LOI_MOI = '?loi-moi=1' // Chỉ đánh dấu lối vào, không phải mã mời.
export const TIEP_TUC_LOI_MOI = `/tham-gia${LOI_MOI}`
export const theoLoiMoi = () => new URLSearchParams(window.location.search).get('loi-moi') === '1'
export const catMaThamGia = (ma: string) => sessionStorage.setItem(KHOA_MA, ma)
export const layMaDaCat = () => sessionStorage.getItem(KHOA_MA)
export const ghiEmailLoiMoi = (email: string) => sessionStorage.setItem(KHOA_EMAIL_MOI, email.toLowerCase())
export const dungEmailLoiMoi = (email: string | null) => !!email && sessionStorage.getItem(KHOA_EMAIL_MOI) === email.toLowerCase()
export function xoaMaDaCat() {
  sessionStorage.removeItem(KHOA_MA)
  sessionStorage.removeItem(KHOA_EMAIL_MOI)
}

/** Điều hướng thường không đọc mã mời đang lưu. */
export function diemDenSauDangNhap(dangChon: DangChon | null): string {
  if (!dangChon) return '/bat-dau'
  return laVaiTro(dangChon.vaiTro) ? TRANG_DAU[dangChon.vaiTro] : '/'
}
