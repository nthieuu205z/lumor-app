import { describe, expect, it } from 'vitest'
import { chuanSdt, dinhDangSdt, linkZalo, nhanThang, tinNhacNo } from './tienTheoNguoi'

const hd = (hoaDonId: number, hanThanhToan: string, conLai: number) => ({ hoaDonId, hanThanhToan, conLai })
// Người nợ 4 tháng (dữ liệu demo kiểu khách phòng 101): trả lộn thứ tự để chắc hàm tự sắp.
const BON_THANG = [hd(4, '2026-10-05', 1_895_000), hd(1, '2026-07-05', 1_895_000), hd(3, '2026-09-05', 1_895_000), hd(2, '2026-08-05', 1_895_000)]

describe('nhanThang', () => {
  it('theo ngày gửi, thiếu thì theo hạn trả; bỏ số 0 đầu', () => {
    // Hoá đơn tháng 7 gửi 25/07, hạn 05/08: nhãn phải là tháng gửi, không phải tháng của hạn.
    expect(nhanThang({ ngayPhatHanh: '2026-07-25', hanThanhToan: '2026-08-05' })).toBe('7/2026')
    expect(nhanThang({ ngayPhatHanh: null, hanThanhToan: '2026-11-05' })).toBe('11/2026')
  })
})

describe('số điện thoại và Zalo', () => {
  it('chuẩn hoá, định dạng 4-3-3, link Zalo', () => {
    expect(chuanSdt('0999 100 001')).toBe('0999100001')
    expect(chuanSdt('+84 999 100 001')).toBe('0999100001')
    expect(dinhDangSdt('0999100001')).toBe('0999 100 001')
    expect(linkZalo('0999100001')).toBe('https://zalo.me/0999100001')
  })
  it('số sai dạng → null, không tạo link chết', () => {
    for (const s of ['', null, undefined, '12345', '1999100001']) expect(linkZalo(s)).toBeNull()
  })
})

describe('tinNhacNo', () => {
  const n = { hoTen: 'Nguyễn Văn Quang Huy', soPhong: '101', tenToaNha: 'An Nhiên Residence', conLai: 7_580_000, hoaDon: [] as { hanThanhToan: string; ngayPhatHanh?: string | null }[] }
  it('nhiều tháng cùng năm: gọi tên cuối, khoảng tháng gọn, tiền có dấu chấm', () => {
    const t = tinNhacNo({ ...n, hoaDon: [{ hanThanhToan: '2026-07-05' }, { hanThanhToan: '2026-10-05' }] }, '30/11/2026')
    expect(t).toBe('Chào anh/chị Huy, phòng 101 An Nhiên Residence còn nợ 7.580.000 ₫ tiền nhà tháng 7–10/2026. Anh/chị vui lòng thanh toán trước ngày 30/11/2026. Cảm ơn anh/chị.')
  })
  it('một tháng; và khác năm giữ đủ năm đầu', () => {
    expect(tinNhacNo({ ...n, hoaDon: [{ hanThanhToan: '2026-07-05' }] }, '30/11/2026')).toContain('tiền nhà tháng 7/2026.')
    expect(tinNhacNo({ ...n, hoaDon: [{ hanThanhToan: '2025-12-05' }, { hanThanhToan: '2026-01-05' }] }, '30/11/2026')).toContain('tháng 12/2025–1/2026.')
  })
})
