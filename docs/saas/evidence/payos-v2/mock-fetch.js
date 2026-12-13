// Mock fetch cho ảnh nghiệm thu payOS v2 (chạy trên vite preview/dev, không backend). Kịch bản chọn bằng localStorage['shoot.scn'].
(() => {
  const scn = localStorage.getItem('shoot.scn') || 'khach-gop'
  const laKhach = scn.startsWith('khach')
  const vaiTro = laKhach ? 'NGUOI_THUE' : 'QUAN_LY'
  localStorage.setItem('miniapart.auth.token', 'header.payload.signature')
  const J = (b, s = 200) => new Response(s === 204 ? null : JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
  const EMV = '00020101021238540010A00000072701240006970422011009876543210208QRIBFTTA5303704540770400005802VN62190515TT100002230000063049B1C'
  const hetHan = () => new Date(Date.now() + 29 * 60000 + 35000).toISOString()
  const yc = (soTien, soHoaDon = 1) => ({ id: 8, trangThai: 'CHO', soTien, qrCode: EMV, checkoutUrl: 'https://pay.payos.vn/web/gop', hetHanLuc: hetHan(), tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', soHoaDon })
  const ky = (id, thang, conLai) => ({
    hoaDonId: id, maHoaDon: `LM-${thang}-101`, toaNhaId: 3, kyId: id, hopDongId: 1, nam: 2026, thang,
    ngayBatDau: null, ngayKetThuc: null, soPhong: '101', maToa: 'AN', tenToaNha: 'An Nhiên Residence',
    ngayPhatHanh: `2026-${String(thang).padStart(2, '0')}-25`, hanThanhToan: `2026-${String(thang).padStart(2, '0')}-05`,
    trangThai: 'QUA_HAN', trangThaiThanhToan: 'QUA_HAN', hopDongTrangThai: 'HIEU_LUC',
    tongTien: conLai, daThu: '0.00', conLai,
  })
  const hoaDonMoi = {
    hoaDonId: 12, maHoaDon: 'LM-12-101', soPhong: '101', nguoiThue: 'Nguyễn Quang Huy',
    ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '3250000.00', daThu: '0.00', conLai: '3250000.00',
    trangThai: 'DA_PHAT_HANH',
    cacDong: [{ tenKhoan: 'Tiền phòng', soLuong: '1', donGia: '3250000.00', thanhTien: '3250000.00', loaiKhoan: 'DICH_VU', dienGiai: '', cacBac: [] }],
  }
  const hoaDonQl = [
    { hoaDonId: 10, maHoaDon: 'LM-10-201', kyId: 8, hopDongId: 1, soPhong: '201', nguoiThue: 'Nguyễn Quang Huy', ngayPhatHanh: '2026-10-01', hanThanhToan: '2026-10-05', tongTien: '1895000.00', daThu: '0.00', conLai: '1895000.00', trangThai: 'QUA_HAN' },
    { hoaDonId: 11, maHoaDon: 'LM-11-201', kyId: 9, hopDongId: 1, soPhong: '201', nguoiThue: 'Nguyễn Quang Huy', ngayPhatHanh: '2026-11-01', hanThanhToan: '2026-11-05', tongTien: '1895000.00', daThu: '0.00', conLai: '1895000.00', trangThai: 'QUA_HAN' },
    { hoaDonId: 12, maHoaDon: 'LM-12-201', kyId: 10, hopDongId: 1, soPhong: '201', nguoiThue: 'Nguyễn Quang Huy', ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '3250000.00', daThu: '0.00', conLai: '3250000.00', trangThai: 'QUA_HAN' },
    { hoaDonId: 13, maHoaDon: 'LM-12-302', kyId: 10, hopDongId: 2, soPhong: '302', nguoiThue: 'Hoàng Tuấn Anh', ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '2000000.00', daThu: '500000.00', conLai: '1500000.00', trangThai: 'DA_THU_MOT_PHAN' },
  ]
  window.__loiChuaKhop = []
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    const m = (init.method || 'GET').toUpperCase()
    if (url === '/api/health') return J({ status: 'UP', database: 'UP' })
    if (url === '/api/auth/me') {
      return J({
        taiKhoan: { id: 1, hoTen: laKhach ? 'Nguyễn Quang Huy' : 'Trần Quản Lý', email: null, soDienThoai: '0900000000' },
        dangChon: { nguoiDungId: 1, vaiTro, toChuc: { id: 1, ten: 'Lumor Demo' } },
        soNgayLech: 0,
      })
    }
    if (url.startsWith('/api/thong-bao')) return J({ thongBao: [], soChuaDoc: 0 })
    if (url === '/api/cong/thanh-toan') return J({ toaNhaId: 3, tenToaNha: 'An Nhiên Residence', payosBat: scn === 'khach-gop' })
    if (url === '/api/cong/hoa-don-moi-nhat') return J({ coHoaDon: true, hoaDon: hoaDonMoi })
    if (url === '/api/cong/hoa-don') return J([ky(12, 12, '3250000.00'), ky(11, 11, '1895000.00'), ky(10, 10, '1895000.00')])
    if (url === '/api/cong/payos/gop' && m === 'POST') return J(yc('7040000.00', 3))
    if (/^\/api\/cong\/hoa-don\/\d+\/payos$/.test(url) && m === 'POST') return J(yc('3250000.00', 1))
    if (url === '/api/toa-nha/3/payos/gop' && m === 'POST') return J(yc('7040000.00', 3))
    if (/^\/api\/payos\/yeu-cau\/\d+$/.test(url)) return J({ trangThai: 'CHO', soTien: '7040000.00', daNhan: '0.00', hoaDonTrangThai: 'QUA_HAN', conNo: '7040000.00', hetHanLuc: hetHan() })
    if (url === '/api/toa-nha') return J([{ id: 3, ten: 'An Nhiên Residence', maToa: 'AN', maNganHang: '970422', tkNganHang: '9876543210', payosBat: true }])
    if (url.startsWith('/api/hoa-don?')) return J(hoaDonQl)
    if (url.startsWith('/api/hop-dong')) {
      return J([
        { id: 1, soPhong: '201', hoTenNguoiThue: 'Nguyễn Quang Huy', nguoiThueId: 11, trangThai: 'HIEU_LUC', tenTrangThai: 'Hiệu lực', phongId: 1, tienCoc: '5000000.00', ngayKetThuc: '2027-01-01' },
        { id: 2, soPhong: '302', hoTenNguoiThue: 'Hoàng Tuấn Anh', nguoiThueId: 12, trangThai: 'HIEU_LUC', tenTrangThai: 'Hiệu lực', phongId: 2, tienCoc: '5000000.00', ngayKetThuc: '2027-01-01' },
      ])
    }
    if (url === '/api/nguoi-thue') return J([{ id: 11, hoTen: 'Nguyễn Quang Huy', soDienThoai: '0999100011' }, { id: 12, hoTen: 'Hoàng Tuấn Anh', soDienThoai: '0999100022' }])
    if (/^\/api\/toa-nha\/\d+\/ky-thanh-toan$/.test(url)) return J([])
    window.__loiChuaKhop.push(`${m} ${url}`)
    return J({}, 404)
  }
})()
