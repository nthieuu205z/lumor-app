import { ChonKyBaoCao } from '../../ChonKyBaoCao'
import { docKy, thamSoKy } from '../../kyBaoCao'
import type * as React from 'react'
import { NHOM_TAB, nhomTabCua, tabDangChon } from '../../dinhTuyen'

/** Tab của các nhóm trang gộp (Thu tiền, Người thuê, Báo cáo…). Là điều hướng trang nên dùng <a href>, không dùng role="tab". */
export function TabTrang({ thanhDuoi, vaiTro, duongDan, search, className }: { thanhDuoi?: boolean; vaiTro: string; duongDan: string; search: string; className?: string }): React.ReactElement | null {
  const nhom = nhomTabCua(vaiTro, duongDan)
  if (!nhom || (thanhDuoi && nhom === 'can-tra')) return null
  const dangChon = tabDangChon(nhom, duongDan, search)
  const baoCao = nhom === 'bao-cao'
  const ky = baoCao ? docKy(search) : null
  const them = ky && /[?&](tuNgay|tatCa)=/.test(search) ? `?${thamSoKy(ky)}` : ''
  const nav = (
    <nav className={['tabs', 'tabs-trang', baoCao && 'report-nav', className].filter(Boolean).join(' ')} aria-label={baoCao ? 'Báo cáo' : 'Các mục của trang'}>
      {NHOM_TAB[nhom].tab.map((t) => (
        <a key={t.href} className="tab" href={t.href + them} aria-current={t.href === dangChon ? 'page' : undefined}>
          {t.nhan}
        </a>
      ))}
    </nav>
  )
  return ky ? <div className="report-tools ma-no-print">{nav}<ChonKyBaoCao key={duongDan} ky={ky} /></div> : nav
}