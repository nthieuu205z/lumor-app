import { danhSachNamChon, khoangCuaThang, phanTichThangNam } from './khoangThoiGianBaoCao'

type Props = {
  cheDo: 'thang' | 'ngay'
  tuNgay: string
  denNgay: string
  namHienTai: number
  namSomNhat?: number | null
  onChange: (tuNgay: string, denNgay: string) => void
}

/** Bộ chọn tháng / năm (gồm "Cả năm") và chế độ chọn khoảng ngày tuỳ ý, dùng chung cho Dashboard Chủ & Báo cáo. */
export function BoLocThangNam({ cheDo, tuNgay, denNgay, namHienTai, namSomNhat, onChange }: Props): React.ReactElement {
  const khopThangNam = phanTichThangNam(tuNgay, denNgay)
  const namDangChon = khopThangNam?.nam ?? Number(denNgay.slice(0, 4) || namHienTai)
  const thangDangChon = khopThangNam === null ? Number(denNgay.slice(5, 7) || 1) : khopThangNam.thang
  const danhSachNam = danhSachNamChon(namHienTai, Math.min(namSomNhat ?? namHienTai, namDangChon))

  const doiThang = (raw: string) => {
    const thang = raw === '' ? null : Number(raw)
    const { tuNgay: tu, denNgay: den } = khoangCuaThang(namDangChon, thang)
    onChange(tu, den)
  }

  const doiNam = (raw: string) => {
    const nam = Number(raw)
    const { tuNgay: tu, denNgay: den } = khoangCuaThang(nam, thangDangChon)
    onChange(tu, den)
  }

  return (
    <div className="bo-loc-thang-nam" role="group" aria-label="Chọn tháng, năm hoặc khoảng ngày">
      {cheDo === 'thang' ? (
        <>
          <label className="bo-loc-o">
            <span className="t-meta">Tháng</span>
            <select
              className="select"
              aria-label="Chọn tháng"
              value={thangDangChon === null ? '' : String(thangDangChon)}
              onChange={(e) => doiThang(e.target.value)}
            >
              <option value="">Cả năm</option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option key={m} value={m}>Tháng {m}</option>
              ))}
            </select>
          </label>
          <label className="bo-loc-o">
            <span className="t-meta">Năm</span>
            <select
              className="select"
              aria-label="Chọn năm"
              value={String(namDangChon)}
              onChange={(e) => doiNam(e.target.value)}
            >
              {danhSachNam.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </label>
        </>
      ) : (
        <>
          <label className="bo-loc-o">
            <span className="t-meta">Từ ngày</span>
            <input
              className="input"
              type="date" required
              aria-label="Từ ngày"
              value={tuNgay}
              max={denNgay || undefined}
              onChange={(e) => onChange(e.target.value, denNgay)}
            />
          </label>
          <label className="bo-loc-o">
            <span className="t-meta">Đến ngày</span>
            <input
              className="input"
              type="date" required
              aria-label="Đến ngày"
              value={denNgay}
              min={tuNgay || undefined}
              onChange={(e) => onChange(tuNgay, e.target.value)}
            />
          </label>
        </>
      )}
      {tuNgay && denNgay && tuNgay > denNgay && <span role="alert" style={{ color: 'var(--ma-urgent)', fontSize: 13 }}>Từ ngày không được sau đến ngày.</span>}
    </div>
  )
}
