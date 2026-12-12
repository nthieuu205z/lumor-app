// Mock fetch cho ảnh nghiệm thu payOS (chạy trên vite dev, không backend). Kịch bản chọn bằng localStorage['shoot.scn'].
(() => {
  const scn = localStorage.getItem('shoot.scn') || 'khach'
  const vaiTro = scn === 'khach' ? 'NGUOI_THUE' : 'CHU'
  localStorage.setItem('miniapart.auth.token', 'header.payload.signature')
  const J = (b, s = 200) => new Response(s === 204 ? null : JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } })
  const EMV = '00020101021238540010A00000072701240006970422011009876543210208QRIBFTTA5303704540732500005802VN62190515TT100001230000063047A2B'
  const hetHan = () => new Date(Date.now() + 29 * 60000 + 41000).toISOString()
  const yc = (soTien) => ({ id: 5, trangThai: 'CHO', soTien, qrCode: EMV, checkoutUrl: 'https://pay.payos.vn/web/abc', hetHanLuc: hetHan(), tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888' })
  const ky = (id, thang, conLai) => ({ hoaDonId: id, maHoaDon: `LM-${thang}-101`, toaNhaId: 3, kyId: id, hopDongId: 1, nam: 2026, thang, ngayBatDau: null, ngayKetThuc: null, soPhong: '101', maToa: 'AN', tenToaNha: 'An Nhiên Residence', ngayPhatHanh: `2026-${String(thang).padStart(2, '0')}-25`, hanThanhToan: `2026-${String(thang).padStart(2, '0')}-05`, trangThai: 'DA_PHAT_HANH', trangThaiThanhToan: 'CHUA_THANH_TOAN', hopDongTrangThai: 'HIEU_LUC', tongTien: '3250000.00', daThu: '0.00', conLai })
  const hoaDon = { hoaDonId: 11, maHoaDon: 'LM-12-101', soPhong: '101', nguoiThue: 'Huy', ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '3250000.00', daThu: '0.00', conLai: '3250000.00', trangThai: 'DA_PHAT_HANH', cacDong: [{ tenKhoan: 'Tiền phòng', soLuong: '1', donGia: '3250000.00', thanhTien: '3250000.00', loaiKhoan: 'DICH_VU', dienGiai: '', cacBac: [] }] }
  let cauHinh = scn === 'cfg-trong'
    ? { daCauHinh: false, mayChuSanSang: true }
    : { daCauHinh: true, cuoi4Client: '4f2a', cuoi4Api: '9c01', cuoi4Checksum: 'd7675', mayChuSanSang: true, webhookUrl: 'https://lumor.id.vn/api/payos/webhook/Xk3pQ9v2LmT7aRb0YzNcHdE4sUwJ1fGi5oAeBt8VqKM', tenTkNhan: null, cuoi4TkNhan: null, kiemTraLuc: null, webhookXacNhanLuc: null }
  if (scn === 'cfg-ok') cauHinh = { ...cauHinh, tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', kiemTraLuc: '2026-12-12T03:02:00Z', webhookXacNhanLuc: '2026-12-12T03:02:10Z' }
  window.__loiChuaKhop = []
  window.fetch = async (input, init = {}) => {
    const url = typeof input === 'string' ? input : input.url
    const m = (init.method || 'GET').toUpperCase()
    if (url === '/api/health') return J({ status: 'UP', database: 'UP' })
    if (url === '/api/auth/me') return J({ taiKhoan: { id: 1, hoTen: scn === 'khach' ? 'Huy Nguyễn' : 'Lê Thị Chủ', email: null, soDienThoai: '0900000000' }, dangChon: { nguoiDungId: 1, vaiTro, toChuc: { id: 1, ten: 'Lumor Demo' } } })
    if (url.startsWith('/api/thong-bao')) return J({ thongBao: [], soChuaDoc: 0 })
    // payOS
    if (url === '/api/payos/cau-hinh' && m === 'GET') return J(cauHinh)
    if (url === '/api/payos/cau-hinh' && m === 'PUT') { cauHinh = { daCauHinh: true, cuoi4Client: '4f2a', cuoi4Api: '9c01', cuoi4Checksum: 'd7675', mayChuSanSang: true, webhookUrl: 'https://lumor.id.vn/api/payos/webhook/Xk3pQ9v2LmT7aRb0YzNcHdE4sUwJ1fGi5oAeBt8VqKM', tenTkNhan: null, cuoi4TkNhan: null, kiemTraLuc: null, webhookXacNhanLuc: null }; return J({}) }
    if (url === '/api/payos/cau-hinh/kiem-tra') { cauHinh = { ...cauHinh, tenTkNhan: 'NGUYEN VAN A', cuoi4TkNhan: '8888', kiemTraLuc: '2026-12-12T03:02:00Z', webhookXacNhanLuc: '2026-12-12T03:02:10Z' }; return J({}) }
    if (/^\/api\/payos\/yeu-cau\/\d+$/.test(url)) return J({ trangThai: 'CHO', soTien: '0', daNhan: '0', hoaDonTrangThai: 'DA_PHAT_HANH', conNo: '0', hetHanLuc: hetHan() })
    if (/^\/api\/cong\/hoa-don\/\d+\/payos$/.test(url)) return J(yc('1895000.00'))
    if (/\/hoa-don\/\d+\/payos$/.test(url)) return J(yc(JSON.parse(init.body).soTien))
    // khách
    if (url === '/api/cong/thanh-toan') return J({ toaNhaId: 3, tenToaNha: 'An Nhiên Residence', maNganHang: '970422', tenNganHang: 'MB', soTaiKhoan: '9876543210', chuTaiKhoan: 'NGUYEN VAN A', noiDungMau: 'LM', payosBat: true })
    if (url === '/api/cong/hoa-don-moi-nhat') return J({ coHoaDon: true, hoaDon })
    if (url === '/api/cong/hoa-don') return J([ky(11, 12, '3250000.00'), ky(10, 11, '1895000.00')].map((h, i, a) => ({ ...h, hoaDonId: 11 - i, kyId: 11 - i, thang: i === 0 ? 12 : 11, ...(i === 1 ? { hanThanhToan: '2026-11-05' } : {}) })))
    // quản lý: màn Thu tiền + ngăn ghi nhận
    if (url === '/api/toa-nha') return J([{ id: 3, ten: 'An Nhiên Residence', maToa: 'AN', maNganHang: '970422', tkNganHang: '9876543210' }])
    if (url === '/api/bao-cao/cong-no') return J({ toaNhaId: null, tinhLuc: '2026-12-12T00:00:00', congNo: [{ hoaDonId: 14, maHoaDon: 'LM-12-101', kyId: 8, hopDongId: 1, toaNhaId: 3, tenToaNha: 'An Nhiên Residence', ngayPhatHanh: '2026-12-01', hanThanhToan: '2026-12-05', tongTien: '3250000.00', daThu: '0.00', conLai: '3250000.00', soPhong: '101', nguoiThueId: 11, hoTenNguoiThue: 'Nguyễn Quang Huy', soNgayQuaHan: 7, trangThai: 'DA_PHAT_HANH', trangThaiThanhToan: 'CHUA_THANH_TOAN' }] })
    if (url === '/api/bao-cao/cong-no/hoa-don/14') return J({ hoaDonId: 14, maHoaDon: 'LM-12-101', soPhong: '101', nguoiThue: 'Nguyễn Quang Huy', trangThai: 'DA_PHAT_HANH', conLai: '3250000.00', cacDong: [] })
    if (url === '/api/hoa-don/14/thanh-toan') return J({ hoaDonId: 14, hopDongId: 1, toaNhaId: 3, kyId: 8, giaoDich: [] })
    if (url.startsWith('/api/hoa-don?')) return J([])
    if (url.startsWith('/api/hop-dong')) return J([])
    if (url === '/api/nguoi-thue') return J([{ id: 11, hoTen: 'Nguyễn Quang Huy', soDienThoai: '0999100011' }])
    if (/^\/api\/toa-nha\/\d+\/ky-thanh-toan$/.test(url)) return J([])
    window.__loiChuaKhop.push(`${m} ${url}`)
    return J({}, 404)
  }
})()
