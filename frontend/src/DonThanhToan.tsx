import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './DonThanhToan.css'
import { Button } from './design/core/Button'
import { dinhDangTien } from './design/core/format'
import { StatusTag } from './design/core/StatusTag'
import { EmptyState } from './design/feedback/EmptyState'
import { useDialogTrap } from './design/feedback/useDialogTrap'
import { DauTrang } from './design/layout/DauTrang'
import { downloadFinanceFile } from './financeApi'
import {
  fetchChiTietDonThanhToan,
  fetchDonThanhToan,
  type ChiTietDonThanhToan,
  type DanhSachDonThanhToan,
  type TrangThaiYeuCauPayos,
} from './managementApi'
import { useBuildings } from './ManagementShared'

type Props = { token: string; mobile?: boolean }

type StatusTone = 'urgent' | 'waiting' | 'done' | 'strong' | 'neutral' | 'closed'

const TRANG_THAI_NHAN: Record<TrangThaiYeuCauPayos, [string, StatusTone]> = {
  CHO: ['Chờ thanh toán', 'neutral'],
  DA_NHAN: ['Đã nhận', 'done'],
  DA_NHAN_MOT_PHAN: ['Nhận một phần', 'waiting'],
  CAN_XU_LY: ['Cần xử lý', 'waiting'],
  HET_HAN: ['Hết hạn', 'neutral'],
  HUY: ['Đã huỷ', 'neutral'],
}

const VAI_TRO_NHAN: Record<string, string> = {
  NGUOI_THUE: 'Khách thuê',
  QUAN_LY: 'Quản lý',
  CHU: 'Chủ nhà',
}

const TRANG_THAI_HOA_DON_NHAN: Record<string, string> = {
  DA_PHAT_HANH: 'Chưa thanh toán',
  QUA_HAN: 'Quá hạn',
  DA_THU_MOT_PHAN: 'Đã thu một phần',
  DA_THANH_TOAN: 'Đã thanh toán',
  DA_HUY: 'Đã huỷ',
  NHAP: 'Nháp',
}

const gioVn = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Ho_Chi_Minh',
  })

const tien = (v: string | null | undefined) => (v == null || Number(v) === 0 ? '—' : `${dinhDangTien(v)} ₫`)

/** Màn chỉ-đọc tra cứu đơn thanh toán payOS cho Chủ và Quản lý. Không có thao tác sửa hay xác nhận tay. */
export default function DonThanhToan({ token, mobile = false }: Props) {
  const { buildings } = useBuildings(token)
  const [q, setQ] = useState('')
  const [trangThai, setTrangThai] = useState('')
  const [toaNhaId, setToaNhaId] = useState<number | null>(null)
  const [tuNgay, setTuNgay] = useState('')
  const [denNgay, setDenNgay] = useState('')
  const [trang, setTrang] = useState(0)
  const [ds, setDs] = useState<DanhSachDonThanhToan | null>(null)
  const [dangTai, setDangTai] = useState(true)
  const [loi, setLoi] = useState<string | null>(null)
  const [reload, setReload] = useState(0)
  const [moOrderCode, setMoOrderCode] = useState<number | null>(null)

  const tai = useCallback(() => {
    let song = true
    setDangTai(true)
    setLoi(null)
    fetchDonThanhToan(token, {
      q,
      trangThai,
      toaNhaId,
      tuNgay: tuNgay || undefined,
      denNgay: denNgay || undefined,
      trang,
      kichThuoc: 20,
    })
      .then((r) => { if (song) setDs(r) })
      .catch((e: unknown) => { if (song) setLoi(e instanceof Error ? e.message : 'Không thể tải danh sách đơn thanh toán.') })
      .finally(() => { if (song) setDangTai(false) })
    return () => { song = false }
  }, [token, q, trangThai, toaNhaId, tuNgay, denNgay, trang, reload])

  useEffect(() => tai(), [tai])

  const resetLoc = () => { setQ(''); setTrangThai(''); setToaNhaId(null); setTuNgay(''); setDenNgay(''); setTrang(0) }
  const coBoLoc = Boolean(q || trangThai || toaNhaId !== null || tuNgay || denNgay)

  return (
    <section className="dtt-trang" data-testid="don-thanh-toan-screen" data-layout-variant={mobile ? 'mobile' : 'desktop'} aria-labelledby="dtt-title">
      <DauTrang
        tieuDe={<span id="dtt-title">Đơn thanh toán</span>}
        phu="Tra mã payOS và kiểm tra tiền đã được ghi vào hoá đơn nào."
      />

      {ds ? (
        <div className="dtt-tom-tat" data-dtt-tom-tat>
          <span><b>{ds.tongDem.cho}</b> chờ thanh toán</span>
          <span><b>{ds.tongDem.daNhan}</b> đã nhận</span>
          <span><b>{ds.tongDem.daNhanMotPhan}</b> nhận một phần</span>
          <span><b>{ds.tongDem.canXuLy}</b> cần xử lý</span>
        </div>
      ) : null}

      <div className="dtt-loc" role="search" aria-label="Lọc đơn thanh toán">
        <input
          className="input dtt-tim"
          type="search"
          aria-label="Tìm mã đơn, khách, phòng"
          placeholder="Tìm mã đơn, khách, phòng"
          value={q}
          onChange={(e) => { setQ(e.target.value); setTrang(0) }}
        />
        <select className="select" aria-label="Trạng thái" value={trangThai} onChange={(e) => { setTrangThai(e.target.value); setTrang(0) }}>
          <option value="">Mọi trạng thái</option>
          {(Object.keys(TRANG_THAI_NHAN) as TrangThaiYeuCauPayos[]).map((k) => (
            <option key={k} value={k}>{TRANG_THAI_NHAN[k][0]}</option>
          ))}
        </select>
        <select className="select" aria-label="Toà nhà" value={toaNhaId ?? ''} onChange={(e) => { setToaNhaId(e.target.value ? Number(e.target.value) : null); setTrang(0) }}>
          <option value="">Mọi toà được giao</option>
          {buildings.map((b) => <option key={b.id} value={b.id}>{b.ten}</option>)}
        </select>
        <input className="input" type="date" aria-label="Từ ngày" value={tuNgay} onChange={(e) => { setTuNgay(e.target.value); setTrang(0) }} />
        <input className="input" type="date" aria-label="Đến ngày" value={denNgay} onChange={(e) => { setDenNgay(e.target.value); setTrang(0) }} />
        {coBoLoc ? <Button variant="text" size="sm" onClick={resetLoc}>Xoá lọc</Button> : null}
      </div>

      <section className="card flush">
        {loi ? (
          <EmptyState kind="error" title={loi} body="Dữ liệu chưa bị thay đổi." actionLabel="Thử lại" onAction={() => setReload((n) => n + 1)} />
        ) : dangTai && !ds ? (
          <EmptyState kind="loading" title="Đang tải đơn thanh toán…" />
        ) : !ds || ds.cacDon.length === 0 ? (
          <EmptyState
            kind={coBoLoc ? 'filtered' : 'first'}
            title={coBoLoc ? 'Không có đơn phù hợp.' : 'Chưa có đơn thanh toán payOS nào.'}
            body={coBoLoc ? 'Thử đổi bộ lọc hoặc từ khoá.' : 'Khi khách hoặc quản lý tạo mã QR payOS, đơn sẽ hiện ở đây.'}
            actionLabel={coBoLoc ? 'Xoá lọc' : undefined}
            onAction={coBoLoc ? resetLoc : undefined}
          />
        ) : (
          <>
            {mobile ? (
              <div className="dtt-ds-m">
                {ds.cacDon.map((d) => {
                  const [nhan, tone] = TRANG_THAI_NHAN[d.trangThai] ?? [d.trangThai, 'neutral' as StatusTone]
                  return (
                    <button key={d.id} type="button" className="dtt-o-m" data-order-row={d.orderCode} onClick={() => setMoOrderCode(d.orderCode)}>
                      <div className="dtt-o-m-hang">
                        <b>#{d.orderCode}{d.giaLap ? ' · Giả lập' : ''}</b>
                        <StatusTag tone={tone}>{nhan}</StatusTag>
                      </div>
                      <div className="dtt-o-m-hang">
                        <span>{d.tenKhach} · P.{d.soPhong}</span>
                        <b style={{ fontVariantNumeric: 'tabular-nums' }}>{dinhDangTien(d.soTienYeuCau)} ₫</b>
                      </div>
                      <div className="dtt-o-m-hang t-meta">
                        <span>{d.tenToaNha}{d.soHoaDon === 0 ? ' · Tiền cọc' : d.soHoaDon > 1 ? ` · ${d.soHoaDon} hoá đơn` : ''}</span>
                        <span>{gioVn(d.taoLuc)}</span>
                      </div>
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table" aria-label="Đơn thanh toán">
                  <thead>
                    <tr>
                      <th scope="col">Mã đơn</th>
                      <th scope="col">Khách / toà</th>
                      <th scope="col">Người tạo</th>
                      <th scope="col" className="num">Dự thu</th>
                      <th scope="col" className="num">Đã nhận</th>
                      <th scope="col">Trạng thái</th>
                      <th scope="col">Giờ tạo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ds.cacDon.map((d) => {
                      const [nhan, tone] = TRANG_THAI_NHAN[d.trangThai] ?? [d.trangThai, 'neutral' as StatusTone]
                      return (
                        <tr key={d.id} data-order-row={d.orderCode} onClick={() => setMoOrderCode(d.orderCode)} style={{ cursor: 'pointer' }}>
                          <td>
                            <button type="button" className="dtt-ma" data-order-btn={d.orderCode} onClick={(e) => { e.stopPropagation(); setMoOrderCode(d.orderCode) }}>#{d.orderCode}</button>
                            {d.giaLap && <div className="td-sub">Giả lập</div>}
                            {d.soHoaDon === 0 ? <div className="td-sub">Tiền cọc</div> : d.soHoaDon > 1 ? <div className="td-sub">{d.soHoaDon} hoá đơn</div> : null}
                          </td>
                          <td>
                            <span className="td-main">{d.tenKhach}</span>
                            <div className="td-sub">{d.soPhong} · {d.tenToaNha}</div>
                          </td>
                          <td>{VAI_TRO_NHAN[d.nguoiTaoVaiTro] ?? d.nguoiTaoTen}</td>
                          <td className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>{dinhDangTien(d.soTienYeuCau)} ₫</td>
                          <td className="num" style={{ fontVariantNumeric: 'tabular-nums' }}>{tien(d.soTienDaNhan)}</td>
                          <td><StatusTag tone={tone}>{nhan}</StatusTag></td>
                          <td style={{ whiteSpace: 'nowrap' }}>{gioVn(d.taoLuc)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <div className="pager">
              <span>{ds.tongSo} đơn thanh toán</span>
              <span className="push" />
              <button type="button" className="pg" aria-label="Trang trước" disabled={ds.trang <= 0} onClick={() => setTrang((p) => Math.max(0, p - 1))}>‹</button>
              <span className="t-meta" style={{ padding: '0 8px' }}>Trang {ds.trang + 1} / {Math.max(1, ds.tongTrang)}</span>
              <button type="button" className="pg" aria-label="Trang sau" disabled={ds.trang + 1 >= ds.tongTrang} onClick={() => setTrang((p) => p + 1)}>›</button>
            </div>
          </>
        )}
      </section>

      {moOrderCode !== null ? (
        <NganChiTietDon token={token} orderCode={moOrderCode} onDong={() => setMoOrderCode(null)} />
      ) : null}
    </section>
  )
}

function NganChiTietDon({ token, orderCode, onDong }: { token: string; orderCode: number; onDong: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useDialogTrap({ open: true, dialogRef: ref, onClose: onDong })
  const [ct, setCt] = useState<ChiTietDonThanhToan | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [loiTaiBienLai, setLoiTaiBienLai] = useState<string | null>(null)

  useEffect(() => {
    let song = true
    setCt(null)
    setLoi(null)
    fetchChiTietDonThanhToan(token, orderCode)
      .then((r) => { if (song) setCt(r) })
      .catch((e: unknown) => { if (song) setLoi(e instanceof Error ? e.message : 'Không tải được chi tiết đơn.') })
    return () => { song = false }
  }, [token, orderCode])

  const [nhan, tone] = ct ? (TRANG_THAI_NHAN[ct.trangThai] ?? [ct.trangThai, 'neutral' as StatusTone]) : ['', 'neutral' as StatusTone]

  return createPortal(
    <div className="tt-nen" onClick={(e) => { if (e.target === e.currentTarget) onDong() }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dtt-ct-title" tabIndex={-1} className="drawer tt-ngan" data-dtt-chi-tiet>
        <div className="drawer-h">
          <div className="tt-ngan-dau">
            <div>
              <div className="t-meta">{ct?.giaLap ? 'Chi tiết đơn giả lập' : 'Chi tiết đơn payOS'}</div>
              <h2 className="h2" id="dtt-ct-title">#{orderCode}</h2>
            </div>
            <Button size="sm" variant="secondary" onClick={onDong}>Đóng</Button>
          </div>
        </div>
        <div className="drawer-b" style={{ display: 'grid', gap: 14 }}>
          {loi ? (
            <EmptyState kind="error" title={loi} actionLabel="Đóng" onAction={onDong} />
          ) : !ct ? (
            <EmptyState kind="loading" title="Đang tải chi tiết đơn…" />
          ) : (
            <>
              <div><StatusTag tone={tone}>{nhan}</StatusTag>{ct.giaLap && <p className="t-meta">Giả lập · Không có chuyển tiền thật</p>}</div>
              <div className="card-sunken">
                <div className="dtt-chi-tiet-dong"><span>Khách thuê</span><strong>{ct.tenKhach}</strong></div>
                <div className="dtt-chi-tiet-dong"><span>Toà / phòng</span><strong>{ct.tenToaNha} · {ct.soPhong}</strong></div>
                <div className="dtt-chi-tiet-dong"><span>Người tạo</span><strong>{VAI_TRO_NHAN[ct.nguoiTaoVaiTro] ?? ct.nguoiTaoTen}</strong></div>
                <div className="dtt-chi-tiet-dong"><span>Giờ tạo</span><strong>{gioVn(ct.taoLuc)}</strong></div>
                <div className="dtt-chi-tiet-dong"><span>Dự thu</span><strong>{dinhDangTien(ct.soTienYeuCau)} ₫</strong></div>
                <div className="dtt-chi-tiet-dong"><span>{ct.giaLap ? 'Số tiền xác nhận giả lập' : 'Ngân hàng báo nhận'}</span><strong>{Number(ct.soTienNganHangBaoNhan) > 0 ? `${dinhDangTien(ct.soTienNganHangBaoNhan)} ₫` : '—'}</strong></div>
                {ct.coChiTietPhanBoXacMinh && ct.soTienDaGhiThu !== null ? (
                  <div className="dtt-chi-tiet-dong"><span>Đã ghi vào hoá đơn</span><strong>{dinhDangTien(ct.soTienDaGhiThu)} ₫</strong></div>
                ) : null}
                {Number(ct.soTienVaoSoDu) > 0 ? (
                  <div className="dtt-chi-tiet-dong"><span>Vào số dư</span><strong>{dinhDangTien(ct.soTienVaoSoDu!)} ₫</strong></div>
                ) : null}
                {ct.hopDongCocId != null ? (
                  <>
                    <div className="dtt-chi-tiet-dong"><span>Tiền cọc</span><strong>Hợp đồng #{ct.hopDongCocId}</strong></div>
                    <div className="dtt-chi-tiet-dong"><span>Đã ghi sổ cọc</span><strong>{dinhDangTien(ct.soTienGhiSoCoc ?? '0')} ₫</strong></div>
                  </>
                ) : null}
              </div>

              {ct.trangThai === 'CAN_XU_LY' ? (
                <div role="alert" className="alert alert-danger" data-dtt-ly-do>
                  {ct.lyDoCanXuLy || (ct.giaLap ? 'Giao dịch cần xử lý trong hộp cát.' : 'Tiền đã về nhưng chưa ghi được đầy đủ. Kiểm tra sổ giao dịch trước khi xử lý.')}
                </div>
              ) : null}

              {ct.hopDongCocId == null && <div>
                <h3 className="h3" style={{ marginBottom: 8 }}>{ct.hoaDon.length} hoá đơn trong đơn</h3>
                {!ct.coChiTietPhanBoXacMinh && Number(ct.soTienNganHangBaoNhan) > 0 ? (
                  <p className="t-meta" style={{ marginBottom: 8 }} data-dtt-don-cu>
                    Đơn cũ chưa có chi tiết phân bổ đã xác minh theo từng hoá đơn.
                  </p>
                ) : null}
                <div className="card-sunken">
                  {ct.hoaDon.map((h) => (
                    <div key={h.hoaDonId} className="dtt-chi-tiet-dong" data-dtt-hd={h.hoaDonId}>
                      <div>
                        <div><b>{h.maHoaDon}</b>{h.thang && h.nam ? ` · ${h.thang}/${h.nam}` : ''}</div>
                        <div className="t-meta">
                          Dự thu {dinhDangTien(h.soTienDuThu)} ₫ · {TRANG_THAI_HOA_DON_NHAN[h.trangThaiHoaDon] ?? h.trangThaiHoaDon}
                          {h.lyDo ? ` · ${h.lyDo}` : ''}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', display: 'grid', gap: 4, justifyItems: 'end' }}>
                        <strong>
                          {ct.coChiTietPhanBoXacMinh && h.soTienDaGhi !== null
                            ? (Number(h.soTienDaGhi) > 0 ? `Đã ghi ${dinhDangTien(h.soTienDaGhi)} ₫` : 'Chưa ghi (0 ₫)')
                            : `${dinhDangTien(h.soTienDuThu)} ₫`}
                        </strong>
                        {h.thanhToanId && h.maBienLai ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => void downloadFinanceFile(token, `/api/thanh-toan/${h.thanhToanId}/bien-lai-pdf`, `${h.maBienLai}.pdf`).catch((e: unknown) => setLoiTaiBienLai(e instanceof Error ? e.message : 'Chưa tải được biên lai.'))}
                          >
                            {h.maBienLai}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>}
              {loiTaiBienLai ? <p role="alert" className="alert alert-danger">{loiTaiBienLai}</p> : null}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}
