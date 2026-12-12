export type NganHangVn = {
  bin: string
  tenNgan: string
  tenDayDu: string
}

export const NGAN_HANG_VN: NganHangVn[] = [
  { bin: '970422', tenNgan: 'MB Bank', tenDayDu: 'Ngân hàng TMCP Quân Đội' },
  { bin: '970436', tenNgan: 'Vietcombank', tenDayDu: 'Ngân hàng TMCP Ngoại thương Việt Nam' },
  { bin: '970407', tenNgan: 'Techcombank', tenDayDu: 'Ngân hàng TMCP Kỹ thương Việt Nam' },
  { bin: '970415', tenNgan: 'VietinBank', tenDayDu: 'Ngân hàng TMCP Công thương Việt Nam' },
  { bin: '970418', tenNgan: 'BIDV', tenDayDu: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  { bin: '970405', tenNgan: 'Agribank', tenDayDu: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn' },
  { bin: '970416', tenNgan: 'ACB', tenDayDu: 'Ngân hàng TMCP Á Châu' },
  { bin: '970432', tenNgan: 'VPBank', tenDayDu: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970423', tenNgan: 'TPBank', tenDayDu: 'Ngân hàng TMCP Tiên Phong' },
  { bin: '970403', tenNgan: 'Sacombank', tenDayDu: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970441', tenNgan: 'VIB', tenDayDu: 'Ngân hàng TMCP Quốc tế Việt Nam' },
  { bin: '970437', tenNgan: 'HDBank', tenDayDu: 'Ngân hàng TMCP Phát triển TP.HCM' },
  { bin: '970426', tenNgan: 'MSB', tenDayDu: 'Ngân hàng TMCP Hàng Hải Việt Nam' },
  { bin: '970448', tenNgan: 'OCB', tenDayDu: 'Ngân hàng TMCP Phương Đông' },
  { bin: '970443', tenNgan: 'SHB', tenDayDu: 'Ngân hàng TMCP Sài Gòn - Hà Nội' },
  { bin: '970440', tenNgan: 'SeABank', tenDayDu: 'Ngân hàng TMCP Đông Nam Á' },
  { bin: '970431', tenNgan: 'Eximbank', tenDayDu: 'Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam' },
  { bin: '970449', tenNgan: 'LPBank', tenDayDu: 'Ngân hàng TMCP Lộc Phát Việt Nam' },
]

export function timNganHangTheoBin(bin?: string | null): NganHangVn | null {
  const ma = bin?.trim()
  if (!ma) return null
  return NGAN_HANG_VN.find((nh) => nh.bin === ma) ?? null
}

export function taiKhoanNhanHopLe(bin?: string | null, tk?: string | null): boolean {
  return /^\d{6}$/.test((bin ?? '').trim()) && /^\d{1,19}$/.test((tk ?? '').trim())
}
