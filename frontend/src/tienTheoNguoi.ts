// V3 "gom tiền theo người": nhãn tháng, và tin nhắc nợ soạn sẵn mở bằng Zalo. Không cần API mới.
import { dinhDangTien } from './design/core/format'

/** "7/2026" — tháng của hoá đơn lấy theo ngày gửi; thiếu ngày gửi (Quản lý) thì theo hạn trả, như ThuTien cũ. */
export function nhanThang(h: { ngayPhatHanh?: string | null; hanThanhToan: string }): string {
  const s = (h.ngayPhatHanh ?? h.hanThanhToan).slice(0, 7)
  return `${Number(s.slice(5, 7))}/${s.slice(0, 4)}`
}

/** Chỉ giữ chữ số; số Việt Nam bắt đầu 0, 9–11 số. Sai dạng → null (ẩn nút Gọi/Zalo, không tạo link chết). */
export function chuanSdt(sdt: string | null | undefined): string | null {
  const s = (sdt ?? '').replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0')
  return /^0\d{8,10}$/.test(s) ? s : null
}

/** "0999 100 001" (V3 §7). Sai dạng thì trả nguyên chuỗi vào. */
export function dinhDangSdt(sdt: string): string {
  const s = chuanSdt(sdt)
  return s && s.length === 10 ? `${s.slice(0, 4)} ${s.slice(4, 7)} ${s.slice(7)}` : sdt
}

/** Zalo cá nhân mở được cuộc trò chuyện theo số điện thoại (V3 câu 3: chưa cần Zalo OA). */
export const linkZalo = (sdt: string | null | undefined) => {
  const s = chuanSdt(sdt)
  return s ? `https://zalo.me/${s}` : null
}

export type NguoiNo = { hoTen: string; soPhong: string; tenToaNha: string; conLai: number; hoaDon: { ngayPhatHanh?: string | null; hanThanhToan: string }[] }

/** Tin nhắc soạn sẵn (V3 lớp nổi "nhac"). `hanTra` dạng "30/11/2026" do bên gọi đặt; người dùng vẫn sửa được trong ô. */
export function tinNhacNo(n: NguoiNo, hanTra: string): string {
  const ten = n.hoTen.trim().split(/\s+/).pop() ?? n.hoTen
  const thang = n.hoaDon.map(nhanThang)
  const [dau, cuoi] = [thang[0], thang[thang.length - 1]]
  // Cùng năm thì gọn "7–10/2026"; khác năm giữ đủ "12/2025–1/2026".
  const khoang = !dau ? '' : dau === cuoi ? ` tháng ${dau}` : ` tháng ${dau.split('/')[1] === cuoi.split('/')[1] ? dau.split('/')[0] : dau}–${cuoi}`
  return `Chào anh/chị ${ten}, phòng ${n.soPhong} ${n.tenToaNha} còn nợ ${dinhDangTien(n.conLai)} ₫ tiền nhà${khoang}. Anh/chị vui lòng thanh toán trước ngày ${hanTra}. Cảm ơn anh/chị.`
}
