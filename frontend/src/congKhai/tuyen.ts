// Đường dẫn công khai. Chi tiết phòng là /phong-trong/:id vì /phong/:id đã là hồ sơ phòng của Chủ/Quản lý trong app (dinhTuyen.ts).
// Nhóm tài khoản: `khach` chỉ cho người chưa đăng nhập (đã đăng nhập thì App chuyển đi trang đầu); `cần token` là /bat-dau, /thiet-lap.
export type TuyenCongKhai =
  | { loai: 'trang-ban' } | { loai: 'tim-phong' } | { loai: 'phong'; id: number } | { loai: 'dang-nhap' }
  | { loai: 'dang-ky' } | { loai: 'xac-thuc-email' } | { loai: 'quen-mat-khau' } | { loai: 'dat-lai-mat-khau' }
  | { loai: 'tham-gia' } | { loai: 'bat-dau' } | { loai: 'thiet-lap' }

const TAI_KHOAN = ['dang-nhap', 'dang-ky', 'xac-thuc-email', 'quen-mat-khau', 'dat-lai-mat-khau', 'tham-gia', 'bat-dau', 'thiet-lap'] as const

export function layTuyenCongKhai(duongDan: string): TuyenCongKhai | null {
  const d = duongDan.length > 1 && duongDan.endsWith('/') ? duongDan.slice(0, -1) : duongDan || '/'
  if (d === '/') return { loai: 'trang-ban' }
  if (d === '/tim-phong' || d === '/kham-pha') return { loai: 'tim-phong' }
  const tk = TAI_KHOAN.find((t) => d === `/${t}`)
  if (tk) return { loai: tk }
  const m = d.match(/^\/phong-trong\/(\d+)$/)
  return m ? { loai: 'phong', id: Number(m[1]) } : null
}

/** Trang dành cho khách: người đã đăng nhập vào thì App đưa về trang đầu (hoặc /bat-dau nếu chưa chọn tổ chức). */
export const laTrangKhach = (t: TuyenCongKhai | null) => !!t && ['dang-nhap', 'dang-ky', 'quen-mat-khau', 'dat-lai-mat-khau'].includes(t.loai)
/** Trang cần token (có thể chưa chọn tổ chức). */
export const canToken = (t: TuyenCongKhai | null) => !!t && (t.loai === 'bat-dau' || t.loai === 'thiet-lap')
