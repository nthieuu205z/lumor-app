import { useEffect, useState } from 'react'
import { danhSachNamChon, khoangCuaThang, phanTichThangNam } from './khoangThoiGianBaoCao'

type Props = {
  tuNgay: string
  denNgay: string
  namHienTai: number
  namSomNhat?: number | null
  onChange: (tuNgay: string, denNgay: string) => void
}

/** Bộ chọn tháng / năm (gồm "Cả năm") và chế độ chọn khoảng ngày tuỳ ý, dùng chung cho Dashboard Chủ & Báo cáo. */
export function BoLocThangNam({ tuNgay, denNgay, namHienTai, namSomNhat, onChange }: Props): React.ReactElement {
  const khopThangNam = phanTichThangNam(tuNgay, denNgay)
  const [cheDoKhoangNgay, setCheDoKhoangNgay] = useState<boolean>(() => khopThangNam === null)
  const [nhapTu, setNhapTu] = useState(tuNgay)
  const [nhapDen, setNhapDen] = useState(denNgay)
  const [loiNgay, setLoiNgay] = useState<string | null>(null)

  useEffect(() => {
    setNhapTu(tuNgay)
    setNhapDen(denNgay)
    setLoiNgay(null)
  }, [tuNgay, denNgay])

  const namDangChon = khopThangNam?.nam ?? Number(denNgay.slice(0, 4) || namHienTai)
  const thangDangChon = khopThangNam === null ? Number(denNgay.slice(5, 7) || 1) : khopThangNam.thang
  const danhSachNam = danhSachNamChon(namHienTai, Math.min(namSomNhat ?? namHienTai, namDangChon))

  const doiThang = (raw: string) => {
    const thang = raw === '' ? null : Number(raw)
    const { tuNgay: tu, denNgay: den } = khoangCuaThang(namDangChon, thang)
    setLoiNgay(null)
    onChange(tu, den)
  }

  const doiNam = (raw: string) => {
    const nam = Number(raw)
    const { tuNgay: tu, denNgay: den } = khoangCuaThang(nam, thangDangChon)
    setLoiNgay(null)
    onChange(tu, den)
  }

  const doiKhoangNgay = (tuMoi: string, denMoi: string) => {
    setNhapTu(tuMoi)
    setNhapDen(denMoi)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tuMoi) || !/^\d{4}-\d{2}-\d{2}$/.test(denMoi)) return
    if (tuMoi > denMoi) {
      setLoiNgay('Từ ngày không được sau đến ngày.')
      return
    }
    setLoiNgay(null)
    onChange(tuMoi, denMoi)
  }

  const batCheDoKhoang = () => {
    const tiep = !cheDoKhoangNgay
    setCheDoKhoangNgay(tiep)
    setLoiNgay(null)
    if (!tiep && khopThangNam === null) {
      const { tuNgay: tu, denNgay: den } = khoangCuaThang(namDangChon, Number(denNgay.slice(5, 7) || 1))
      onChange(tu, den)
    }
  }

  return (
    <div className="bo-loc-thang-nam" role="group" aria-label="Chọn tháng, năm hoặc khoảng ngày">
      {!cheDoKhoangNgay ? (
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
              type="date"
              aria-label="Từ ngày"
              value={nhapTu}
              max={nhapDen || undefined}
              onChange={(e) => doiKhoangNgay(e.target.value, nhapDen)}
            />
          </label>
          <label className="bo-loc-o">
            <span className="t-meta">Đến ngày</span>
            <input
              className="input"
              type="date"
              aria-label="Đến ngày"
              value={nhapDen}
              min={nhapTu || undefined}
              onChange={(e) => doiKhoangNgay(nhapTu, e.target.value)}
            />
          </label>
        </>
      )}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-pressed={cheDoKhoangNgay}
        onClick={batCheDoKhoang}
      >
        {cheDoKhoangNgay ? 'Theo tháng / năm' : 'Từ ngày – đến ngày'}
      </button>
      {loiNgay ? <span role="alert" style={{ color: 'var(--ma-urgent)', fontSize: 13 }}>{loiNgay}</span> : null}
    </div>
  )
}
