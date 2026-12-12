// Dữ liệu mẫu cho test: dạng /api/auth/login và /api/auth/me của backend mới (tài khoản + thành viên đang chọn).
import type { ThongTinNguoiDung } from './api'

export const dangChonMau = (n: Pick<ThongTinNguoiDung, 'id' | 'vaiTro'>) => ({ nguoiDungId: n.id, vaiTro: n.vaiTro, toChuc: { id: 1, ten: 'Lumor Demo' } })
export const meMau = (n: Pick<ThongTinNguoiDung, 'id' | 'hoTen' | 'soDienThoai' | 'vaiTro'>) => ({ taiKhoan: { id: n.id, hoTen: n.hoTen, email: null, soDienThoai: n.soDienThoai }, dangChon: dangChonMau(n), soNgayLech: 0 })
export const dangNhapMau = (n: Pick<ThongTinNguoiDung, 'id' | 'vaiTro'>) => ({ token: 'header.payload.signature', thoiHanGiay: 1800, dangChon: dangChonMau(n) })
