const NGAY_MS = 86_400_000

let soNgayLech = 0

/** Đồng hồ nghiệp vụ đồng bộ độ lệch ngày từ GET /api/auth/me (mặc định 0). */
export function datSoNgayLech(n: number): void {
  soNgayLech = Number.isFinite(n) ? Math.trunc(n) : 0
}

export function bayGio(): Date {
  return new Date(Date.now() + soNgayLech * NGAY_MS)
}

export function homNayIso(): string {
  const phanNgay = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(bayGio())
  const lay = (type: string) => phanNgay.find((part) => part.type === type)?.value ?? ''
  return `${lay('year')}-${lay('month')}-${lay('day')}`
}
