// Mock fetch cho ảnh nghiệm thu Đơn thanh toán & Kết quả khách (390/1440, không backend).
(() => {
  const scn = localStorage.getItem('shoot.scn') || 'chu-list'
  const laKhach = scn.startsWith('khach')
  const vaiTro = laKhach ? 'NGUOI_THUE' : 'CHU'
  localStorage.setItem('miniapart.auth.token', 'header.payload.signature')
  const J = (b, s = 200) => new Response(s === 204 ? null : JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
  const EMV = '00020101021238540010A00000072701240006970422011009876543210208QRIBFTTA5303704540770400005802VN62190515TT1000024530000063049B1C'
  const hetHan = () => new Date(Date.now() + 29 * 60000 + 35000).toISOString()

  const dsDon = {
    tongDem: { cho: 1, daNhan: 2, daNhanMotPhan: 1, canXuLy: 1, hetHan: 1, huy: 1, tong: 7 },
    cacDon: [
      { id: 7, orderCode: 100245, tenKhach: 'Lê Hoài An', soPhong: '103', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Lê Hoài An', nguoiTaoVaiTro: 'NGUOI_THUE', soTienYeuCau: '7040000.00', soTienDaNhan: '0.00', trangThai: 'CHO', soHoaDon: 3, taoLuc: '2026-12-13T03:42:00Z' },
      { id: 6, orderCode: 100244, tenKhach: 'Phạm Đình Phúc', soPhong: '201', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Phạm Đức Anh', nguoiTaoVaiTro: 'QUAN_LY', soTienYeuCau: '3150000.00', soTienDaNhan: '3150000.00', trangThai: 'DA_NHAN', soHoaDon: 1, taoLuc: '2026-12-13T03:35:00Z' },
      { id: 5, orderCode: 100243, tenKhach: 'Đặng Thu Trang', soPhong: '301', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Đặng Thu Trang', nguoiTaoVaiTro: 'NGUOI_THUE', soTienYeuCau: '3200000.00', soTienDaNhan: '2000000.00', trangThai: 'DA_NHAN_MOT_PHAN', soHoaDon: 1, taoLuc: '2026-12-13T03:16:00Z' },
      { id: 4, orderCode: 100242, tenKhach: 'Bùi Đức Minh', soPhong: '302', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Bùi Đức Minh', nguoiTaoVaiTro: 'NGUOI_THUE', soTienYeuCau: '3300000.00', soTienDaNhan: '3300000.00', trangThai: 'CAN_XU_LY', soHoaDon: 1, taoLuc: '2026-12-13T02:54:00Z' },
      { id: 3, orderCode: 100241, tenKhach: 'Nguyễn Hồng Mai', soPhong: '206', toaNhaId: 6, tenToaNha: 'Vườn Nắng Apartment', nguoiTaoTen: 'Trần Ngọc Mai', nguoiTaoVaiTro: 'CHU', soTienYeuCau: '2850000.00', soTienDaNhan: '2850000.00', trangThai: 'DA_NHAN', soHoaDon: 1, taoLuc: '2026-12-13T02:40:00Z' },
      { id: 2, orderCode: 100240, tenKhach: 'Nguyễn Quỳnh Anh', soPhong: '102', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Nguyễn Quỳnh Anh', nguoiTaoVaiTro: 'NGUOI_THUE', soTienYeuCau: '2950000.00', soTienDaNhan: '0.00', trangThai: 'HET_HAN', soHoaDon: 1, taoLuc: '2026-12-13T02:10:00Z' },
      { id: 1, orderCode: 100239, tenKhach: 'Trần Minh Quân', soPhong: '402', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', nguoiTaoTen: 'Phạm Đức Anh', nguoiTaoVaiTro: 'QUAN_LY', soTienYeuCau: '2990000.00', soTienDaNhan: '0.00', trangThai: 'HUY', soHoaDon: 1, taoLuc: '2026-12-13T01:44:00Z' },
    ],
    tongSo: 7, trang: 0, kichThuoc: 20, tongTrang: 1,
  }

  const chiTiet100244 = {
    id: 6, orderCode: 100244, trangThai: 'DA_NHAN', tenKhach: 'Phạm Đình Phúc', soPhong: '201', toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy',
    nguoiTaoTen: 'Phạm Đức Anh', nguoiTaoVaiTro: 'QUAN_LY', soTienYeuCau: '3150000.00', soTienNganHangBaoNhan: '3150000.00', soTienDaGhiThu: '3150000.00',
    coChiTietPhanBoXacMinh: true, lyDoCanXuLy: null, taoLuc: '2026-12-13T03:35:00Z', hetHanLuc: '2026-12-13T04:05:00Z',
    hoaDon: [{ hoaDonId: 44, maHoaDon: 'HD-201-12', thang: 12, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienDuThu: '3150000.00', soTienDaGhi: '3150000.00', trangThaiPhanBo: 'DA_GHI', lyDo: null, thanhToanId: 88, maBienLai: 'BL-202612-0088' }],
  }

  const ketQuaKhach = {
    trangThai: 'DA_NHAN',
    soTien: '7040000.00',
    daNhan: '7040000.00',
    hoaDonTrangThai: 'DA_THANH_TOAN',
    conNo: '0.00',
    hetHanLuc: hetHan(),
    orderCode: 100245,
    lyDoCanXuLy: null,
    coChiTietPhanBoXacMinh: true,
    hoaDon: [
      { hoaDonId: 10, maHoaDon: 'HD-103-10', thang: 10, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienYeuCau: '2300000.00', soTienDaGhi: '2300000.00', conNo: '0.00', thanhToanId: 91, maBienLai: 'BL-202612-0091' },
      { hoaDonId: 11, maHoaDon: 'HD-103-11', thang: 11, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienYeuCau: '2340000.00', soTienDaGhi: '2340000.00', conNo: '0.00', thanhToanId: 92, maBienLai: 'BL-202612-0092' },
      { hoaDonId: 12, maHoaDon: 'HD-103-12', thang: 12, nam: 2026, trangThaiHoaDon: 'DA_THANH_TOAN', soTienYeuCau: '2400000.00', soTienDaGhi: '2400000.00', conNo: '0.00', thanhToanId: 93, maBienLai: 'BL-202612-0093' },
    ],
    bienLai: [
      { thanhToanId: 91, maBienLai: 'BL-202612-0091', maHoaDon: 'HD-103-10', soTien: '2300000.00' },
      { thanhToanId: 92, maBienLai: 'BL-202612-0092', maHoaDon: 'HD-103-11', soTien: '2340000.00' },
      { thanhToanId: 93, maBienLai: 'BL-202612-0093', maHoaDon: 'HD-103-12', soTien: '2400000.00' },
    ],
  }

  const ky = (id, thang, conLai) => ({
    hoaDonId: id, maHoaDon: `HD-103-${thang}`, toaNhaId: 2, kyId: id, hopDongId: 1, nam: 2026, thang,
    ngayBatDau: null, ngayKetThuc: null, soPhong: '103', maToa: 'NX', tenToaNha: 'Nhà Xanh Cầu Giấy',
    ngayPhatHanh: `2026-${String(thang).padStart(2, '0')}-25`, hanThanhToan: `2026-${String(thang).padStart(2, '0')}-05`,
    trangThai: 'QUA_HAN', trangThaiThanhToan: 'QUA_HAN', hopDongTrangThai: 'HIEU_LUC', tongTien: conLai, daThu: '0.00', conLai,
  })

  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    const m = (init.method || 'GET').toUpperCase()
    if (url === '/api/health') return J({ status: 'UP', database: 'UP' })
    if (url === '/api/auth/me') {
      return J({
        taiKhoan: { id: 1, hoTen: laKhach ? 'Lê Hoài An' : 'Trần Ngọc Mai', email: null, soDienThoai: '0900000000' },
        dangChon: { nguoiDungId: 1, vaiTro, toChuc: { id: 1, ten: 'Lumor Demo' } },
        soNgayLech: 0,
      })
    }
    if (url.startsWith('/api/thong-bao')) return J({ thongBao: [], soChuaDoc: 0 })
    if (url === '/api/toa-nha') return J([{ id: 2, ten: 'Nhà Xanh Cầu Giấy', payosBat: true }, { id: 6, ten: 'Vườn Nắng Apartment', payosBat: true }])
    if (url.startsWith('/api/payos/don-thanh-toan?')) return J(dsDon)
    if (url === '/api/payos/don-thanh-toan/100244') return J(chiTiet100244)
    if (url === '/api/cong/thanh-toan') return J({ toaNhaId: 2, tenToaNha: 'Nhà Xanh Cầu Giấy', payosBat: true })
    if (url === '/api/cong/hoa-don-moi-nhat') return J({ coHoaDon: true, hoaDon: { hoaDonId: 12, maHoaDon: 'HD-103-12', soPhong: '103', nguoiThue: 'Lê Hoài An', ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '2400000.00', daThu: '0.00', conLai: '2400000.00', trangThai: 'DA_PHAT_HANH', cacDong: [] } })
    if (url === '/api/cong/hoa-don') return J([ky(12, 12, '2400000.00'), ky(11, 11, '2340000.00'), ky(10, 10, '2300000.00')])
    if (url === '/api/cong/payos/gop' && m === 'POST') return J({ id: 7, trangThai: 'CHO', soTien: '7040000.00', qrCode: EMV, checkoutUrl: 'https://pay.payos.vn/web/gop', hetHanLuc: hetHan(), tenTkNhan: 'TRAN NGOC MAI', cuoi4TkNhan: '0102', soHoaDon: 3 })
    if (/^\/api\/payos\/yeu-cau\/\d+$/.test(url)) return J(ketQuaKhach)
    return J({}, 404)
  }
})()
