import type { ThongTinDongTieuThuBaoCao } from './api'
import { Button } from './design/core/Button'

// shortcut: API Excel chỉ nhận một kyId. Dùng SpreadsheetML cho nhiều kỳ đã lọc đến khi API nhận khoảng ngày.
export function XuatTieuThu({ rows }: { rows: ThongTinDongTieuThuBaoCao[] }) {
  function xuat() {
    const ds = [
      ['Kỳ', 'Từ ngày', 'Đến ngày', 'Toà nhà', 'Phòng', 'Dịch vụ', 'Đơn vị', 'Chỉ số đầu', 'Chỉ số cuối', 'Cuối công tơ cũ', 'Đầu công tơ mới', 'Mức tiêu thụ', 'Trạng thái'],
      ...rows.map(r => [r.nhanKy, r.tuNgay, r.denNgay, r.tenToaNha, r.soPhong, r.tenDichVu, r.donVi, r.chiSoDau, r.chiSoCuoi, r.chiSoCuoiCongToCu, r.chiSoDauCongToMoi, r.mucTieuThu, r.coDuLieu ? 'Đã ghi' : 'Chưa có dữ liệu']),
    ]
    const xml = new DOMParser().parseFromString(`<?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Tiêu thụ"><Table/></Worksheet></Workbook>`, 'application/xml')
    const ns = xml.documentElement.namespaceURI!
    const bang = xml.getElementsByTagName('Table')[0]
    for (const values of ds) {
      const row = bang.appendChild(xml.createElementNS(ns, 'Row'))
      values.forEach((value, i) => {
        const cell = row.appendChild(xml.createElementNS(ns, 'Cell'))
        if (value == null) return
        const data = cell.appendChild(xml.createElementNS(ns, 'Data'))
        data.setAttributeNS(ns, 'ss:Type', i >= 7 && i <= 11 && /^-?\d+(\.\d+)?$/.test(value) ? 'Number' : 'String')
        data.textContent = value
      })
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(xml)], { type: 'application/vnd.ms-excel' }))
    a.download = 'bao-cao-tieu-thu.xml'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return <Button variant="secondary" blocked={!rows.length} blockedReason="Không có dữ liệu trong kỳ." onClick={xuat}>Xuất Excel</Button>
}
