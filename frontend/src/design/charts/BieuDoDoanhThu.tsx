import { useEffect, useRef, useState, type ReactElement } from 'react'
import { duongVaVung, mocTruc } from './bieuDo'
import { rutGonTien } from './BieuDoCot'
import { dinhDangTien } from '../core/format'
import type { ChuoiVung } from './BieuDoVung'

export function BieuDoDoanhThu({ nhan, chuoi, kyCuoiDangMo }: {
  nhan: readonly string[]
  chuoi: readonly ChuoiVung[]
  kyCuoiDangMo: boolean
}): ReactElement {
  const box = useRef<HTMLDivElement>(null)
  const [rong, setRong] = useState(280)
  const [ky, setKy] = useState<string>()
  useEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => { if (el.clientWidth) setRong(el.clientWidth) }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const dau = Math.max(0, nhan.findIndex((_, i) => chuoi.some(c => c.giaTri[i] != null)))
  const thang = nhan.slice(dau)
  const cuoi = thang.length - 1
  const selected = thang.indexOf(ky ?? '')
  const idx = selected >= 0 ? selected : cuoi
  const moc = mocTruc(Math.max(0, ...chuoi.flatMap(c => c.giaTri.map(v => v ?? 0))))
  const tran = moc.at(-1) ?? 1
  const khung = { rong, cao: 224, trai: 19, phai: 54, tren: 12, duoi: 30 }
  const y = (v: number) => khung.cao - khung.duoi - (v / tran) * (khung.cao - khung.tren - khung.duoi)
  const graphs = chuoi.map(c => {
    const values = c.giaTri.slice(dau)
    const points = duongVaVung(values, tran, khung)
    const closed = kyCuoiDangMo ? values.map((v, i) => i === cuoi ? null : v) : values
    return { ...points, closed: duongVaVung(closed, tran, khung).duong }
  })
  const xs = graphs[0]?.xs ?? []
  const skip = Math.max(1, Math.ceil(thang.length * 50 / (rong - khung.trai - khung.phai)))
  const mo = kyCuoiDangMo && idx === cuoi
  const tien = (v: number | null | undefined) => v == null ? '—' : `${dinhDangTien(v)}\u00a0₫`

  return (
    <div className="dt-revenue">
      <div className="dt-readout" aria-live="polite" aria-atomic="true">
        <div className="dt-date"><span>Tháng {thang[idx]}</span>{mo ? <small>Chưa chốt</small> : null}</div>
        {chuoi.map(c => <div className="dt-metric" key={c.ten}><span className="dt-series-label">{c.ten}</span><strong className="dt-value">{tien(c.giaTri[idx + dau])}</strong></div>)}
      </div>
      <div ref={box} data-revenue-control tabIndex={0} role="region" aria-label="Doanh thu theo tháng. Dùng mũi tên trái hoặc phải để xem số từng tháng."
        onKeyDown={e => {
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
          e.preventDefault()
          setKy(thang[Math.max(0, Math.min(cuoi, idx + (e.key === 'ArrowLeft' ? -1 : 1)))])
        }}>
        <svg className="dt-svg" width={rong} height={khung.cao} aria-hidden="true">
          {moc.map(v => <g key={v}><line className="dt-grid" x1={khung.trai} x2={rong - khung.phai} y1={y(v)} y2={y(v)} /><text className="dt-y" x={rong - khung.phai + 9} y={y(v) + 4}>{rutGonTien(v)}</text></g>)}
          <line className="dt-axis" x1={rong - khung.phai} x2={rong - khung.phai} y1={khung.tren} y2={y(0)} />
          {idx >= 0 ? <line className="dt-guide" x1={xs[idx]} x2={xs[idx]} y1={khung.tren} y2={y(0)} /> : null}
          {graphs.map((g, n) => g.closed.includes('L') ? <path key={chuoi[n].ten} className="dt-line" d={g.closed} stroke={chuoi[n].mau} strokeDasharray={n === 1 ? '4 3' : undefined} /> : null)}
          {graphs.map((g, n) => g.diem.map((d, i) => d ? <circle key={`${n}-${i}`} className="dt-point" data-month={thang[i]} data-open={kyCuoiDangMo && i === cuoi} cx={d.x} cy={d.y} r={(i === idx ? 5 : 3.5) - n * 1.25} style={{ color: chuoi[n].mau }}><title>{`${thang[i]} · ${chuoi[n].ten}: ${tien(chuoi[n].giaTri[i + dau])}`}</title></circle> : null))}
          {thang.map((t, i) => {
            const left = i === 0 ? 0 : (xs[i - 1] + xs[i]) / 2
            const right = i === cuoi ? rong - khung.phai + 6 : (xs[i] + xs[i + 1]) / 2
            return <g key={t}>
              {(i === cuoi || (i % skip === 0 && cuoi - i >= skip)) ? <text className="dt-x" x={xs[i]} y={khung.cao - 10} textAnchor="middle">{t}</text> : null}
              <rect className="dt-target" data-select-month={t} x={left} y={0} width={right - left} height={khung.cao} fill="transparent" onPointerEnter={e => { if (e.pointerType === 'mouse') setKy(t) }} onClick={() => setKy(t)} />
            </g>
          })}
        </svg>
      </div>
      <div className="sr-only">
        <table>
          <caption>Doanh thu theo tháng{kyCuoiDangMo ? ' · kỳ cuối chưa chốt' : ''} · đơn vị đồng</caption>
          <thead><tr><th scope="col">Tháng</th>{chuoi.map(c => <th scope="col" key={c.ten}>{c.ten}</th>)}</tr></thead>
          <tbody>{nhan.map((thang, i) => <tr key={thang}><th scope="row">{thang}</th>{chuoi.map(c => <td key={c.ten}>{c.giaTri[i] ?? '—'}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </div>
  )
}
