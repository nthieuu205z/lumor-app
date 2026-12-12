import { describe, expect, it } from 'vitest'
import { danhSachNamChon, dauThangLui, khoangCuaThang, nhanKhoangMoTa, phanTichThangNam } from './khoangThoiGianBaoCao'

describe('khoangThoiGianBaoCao', () => {
  it('tính trọn tháng gồm năm nhuận và trọn cả năm', () => {
    expect(khoangCuaThang(2024, 2)).toEqual({ tuNgay: '2024-02-01', denNgay: '2024-02-29' })
    expect(khoangCuaThang(2025, 2)).toEqual({ tuNgay: '2025-02-01', denNgay: '2025-02-28' })
    expect(khoangCuaThang(2026, 8)).toEqual({ tuNgay: '2026-08-01', denNgay: '2026-08-31' })
    expect(khoangCuaThang(2025, null)).toEqual({ tuNgay: '2025-01-01', denNgay: '2025-12-31' })
  })

  it('nhận diện tháng, cả năm hoặc khoảng tuỳ chọn và tạo nhãn mô tả đúng', () => {
    expect(phanTichThangNam('2026-08-01', '2026-08-31')).toEqual({ nam: 2026, thang: 8 })
    expect(phanTichThangNam('2025-01-01', '2025-12-31')).toEqual({ nam: 2025, thang: null })
    expect(phanTichThangNam('2026-07-01', '2026-09-30')).toBeNull()

    expect(nhanKhoangMoTa('2026-08-01', '2026-08-31')).toBe('trong tháng 08/2026')
    expect(nhanKhoangMoTa('2025-01-01', '2025-12-31')).toBe('trong năm 2025')
    expect(nhanKhoangMoTa('2026-07-01', '2026-12-12')).toBe('trong kỳ đã chọn')
  })

  it('tạo danh sách năm giảm dần từ năm hiện tại tới năm dữ liệu sớm nhất', () => {
    expect(danhSachNamChon(2026, 2024)).toEqual([2026, 2025, 2024, 2023, 2022])
    expect(danhSachNamChon(2026, 2020)).toEqual([2026, 2025, 2024, 2023, 2022, 2021, 2020])
    expect(dauThangLui('2026-02-15', 2)).toBe('2025-12-01')
  })
})
