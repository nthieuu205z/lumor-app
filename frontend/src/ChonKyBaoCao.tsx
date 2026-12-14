import { useEffect, useRef, useState } from 'react'
import { Icon } from './design/core/Icon'
import { dinhDangNgayIso } from './design/core/format'
import { BoLocThangNam } from './BoLocThangNam'
import { ngayKinhDoanhHienTai, khoangCuaThang, phanTichThangNam } from './khoangThoiGianBaoCao'
import { doiKy, hopLe, kyNhanh, thamSoKy, type Ky } from './kyBaoCao'

export function ChonKyBaoCao({ ky }: { ky: Ky }) {
  const [mo, setMo] = useState(false)
  const [nhap, setNhap] = useState<'thang' | 'ngay' | null>(null)
  const [tam, setTam] = useState(ky)
  const goc = useRef<HTMLDivElement>(null)
  const nut = useRef<HTMLButtonElement>(null)
  const homNay = ngayKinhDoanhHienTai()
  const ds = kyNhanh(homNay)
  const dangChon = ds.find(([, k]) => thamSoKy(k) === thamSoKy(ky))?.[0]
  const thangNam = phanTichThangNam(ky.tuNgay, ky.denNgay)
  const ngay = `${dinhDangNgayIso(ky.tuNgay)} – ${dinhDangNgayIso(ky.denNgay)}`
  const nhan = dangChon ?? (thangNam ? thangNam.thang ? `Tháng ${ky.tuNgay.slice(5,7)}/${thangNam.nam}` : `Năm ${thangNam.nam}` : ngay)
  const dong = () => { setMo(false); nut.current?.focus({ preventScroll: true }) }
  const chon = (k: Ky) => { dong(); if (thamSoKy(k) !== thamSoKy(ky)) doiKy(k) }
  useEffect(() => {
    if (!mo) return
    const ngoai = (e: Event) => { if (!goc.current?.contains(e.target as Node)) setMo(false) }
    document.addEventListener('pointerdown', ngoai)
    document.addEventListener('focusin', ngoai)
    return () => { document.removeEventListener('pointerdown', ngoai); document.removeEventListener('focusin', ngoai) }
  }, [mo])
  return <div className="ky-bao-cao" ref={goc} onKeyDown={e => { if (mo && e.key === 'Escape') { e.preventDefault(); dong() } }}>
    <button ref={nut} type="button" className="ky-mo" aria-expanded={mo} aria-label={`Thời gian báo cáo: ${nhan}`} onClick={() => { setNhap(null); setMo(!mo) }}>
      <Icon name="calendar" /><span>{nhan}</span>{dangChon && !ky.tatCa && <small>{ngay}</small>}<Icon name="chevron-down" size="sm" />
    </button>
    {mo && <div className="ky-panel" role="group" aria-label="Thời gian cho cả 4 báo cáo">
      <div className="ky-head"><strong>Thời gian báo cáo</strong><button type="button" aria-label="Đóng" onClick={dong}><Icon name="x" size="sm" /></button></div>
      <div className="ky-list">
        {ds.map(([ten,k]) => <button type="button" key={ten} aria-pressed={!nhap && ten===dangChon} onClick={() => chon(k)}>{ten}{!nhap && ten===dangChon && <Icon name="check" size="sm" />}</button>)}
      </div>
      <div className="ky-list ky-custom">
        <button type="button" aria-pressed={nhap==='thang'} onClick={() => { setTam(phanTichThangNam(ky.tuNgay,ky.denNgay) ? ky : khoangCuaThang(Number(ky.denNgay.slice(0,4)),Number(ky.denNgay.slice(5,7)))); setNhap('thang') }}>Chọn tháng/năm</button>
        <button type="button" aria-pressed={nhap==='ngay'} onClick={() => { setTam({tuNgay:ky.tatCa ? homNay.slice(0,8)+'01' : ky.tuNgay,denNgay:ky.denNgay}); setNhap('ngay') }}>Từ ngày – đến ngày</button>
      </div>
      {nhap && <form onSubmit={e => { e.preventDefault(); if (hopLe(tam.tuNgay,tam.denNgay)) chon(tam) }}>
        <BoLocThangNam key={nhap} cheDo={nhap} tuNgay={tam.tuNgay} denNgay={tam.denNgay} namHienTai={Number(homNay.slice(0,4))} namSomNhat={Number(homNay.slice(0,4))-10} onChange={(tuNgay,denNgay)=>setTam({tuNgay,denNgay})} />
        {tam.tuNgay && tam.denNgay && tam.tuNgay<=tam.denNgay && !hopLe(tam.tuNgay,tam.denNgay) && <p role="alert">Chọn khoảng thời gian tối đa 10 năm.</p>}
        <button type="submit" className="btn btn-primary" disabled={!hopLe(tam.tuNgay,tam.denNgay)}>Áp dụng</button>
      </form>}
    </div>}
  </div>
}
