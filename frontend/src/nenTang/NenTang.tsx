import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchSoLieuNenTang, fetchToChucNenTang, khoaToChuc, moKhoaToChuc, type SoLieuNenTang, type ToChucNenTang } from '../api'
import { Button } from '../design/core/Button'
import { StatusTag } from '../design/core/StatusTag'
import { ConfirmDialog } from '../design/feedback/ConfirmDialog'
import { EmptyState } from '../design/feedback/EmptyState'
import { Toast } from '../design/feedback/Toast'
import { Card } from '../design/layout/Card'
import { DauTrang } from '../design/layout/DauTrang'
import { KhoiSo } from '../design/layout/KhoiSo'
import { ScreenNotice } from '../design/layout/Screen'
import { DataTable, type DataTableColumn } from '../design/table/DataTable'

const ngay = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('vi-VN') : '—')

export default function NenTang({ token }: { token: string }) {
  const [ds, setDs] = useState<ToChucNenTang[]>([])
  const [so, setSo] = useState<SoLieuNenTang | null>(null)
  const [loi, setLoi] = useState<string | null>(null)
  const [tin, setTin] = useState<string | null>(null)
  const [khoa, setKhoa] = useState<ToChucNenTang | null>(null)
  const [lyDo, setLyDo] = useState('')
  const [loiKhoa, setLoiKhoa] = useState<string | null>(null)

  const tai = useCallback(async () => {
    try { const [d, s] = await Promise.all([fetchToChucNenTang(token), fetchSoLieuNenTang(token)]); setDs(d); setSo(s); setLoi(null) } catch (e) { setLoi(e instanceof Error ? e.message : 'Không thể tải dữ liệu nền tảng.') }
  }, [token])
  useEffect(() => { void tai() }, [tai])

  const chay = async (viec: () => Promise<unknown>, thanhCong: string) => {
    setTin(null)
    try { await viec(); setTin(thanhCong); await tai() } catch (e) { setLoi(e instanceof Error ? e.message : 'Không thể thực hiện thao tác.') }
  }
  const dem = (tt: string) => ds.filter((t) => t.trangThai === tt).length
  const chips = useMemo(() => [
    { key: 'TAT_CA', label: 'Tất cả', match: () => true },
    { key: 'HOAT_DONG', label: 'Đang hoạt động', match: (t: ToChucNenTang) => t.trangThai === 'HOAT_DONG' },
    { key: 'BI_KHOA', label: 'Đã khoá', match: (t: ToChucNenTang) => t.trangThai === 'BI_KHOA' },
  ], [])
  const cot: DataTableColumn<ToChucNenTang>[] = [
    { key: 'ten', label: 'Tổ chức', sortable: true, sortValue: (t) => t.ten, render: (t) => <><b>{t.ten}</b><br /><small>{t.ma}</small></> },
    { key: 'tao', label: 'Tạo lúc', sortable: true, sortValue: (t) => t.taoLuc, render: (t) => ngay(t.taoLuc) },
    { key: 'toa', label: 'Toà · phòng', align: 'num', render: (t) => `${t.soToaNha} · ${t.soPhong}` },
    { key: 'tv', label: 'Thành viên', render: (t) => Object.values(t.thanhVienTheoVai).reduce((a, b) => a + b, 0) },
    { key: 'dn', label: 'Đăng nhập gần nhất', render: (t) => ngay(t.dangNhapGanNhat) },
    { key: 'tt', label: 'Trạng thái', render: (t) => t.trangThai === 'HOAT_DONG' ? <StatusTag tone="done">Hoạt động</StatusTag> : <StatusTag tone="urgent">Đã khoá</StatusTag> },
    { key: 'thaoTac', label: 'Thao tác', the: 'hanh-dong', render: (t) => t.trangThai === 'HOAT_DONG'
      ? <Button size="sm" variant="secondary" onClick={() => { setLyDo(''); setLoiKhoa(null); setKhoa(t) }}>Khoá<span className="sr-only"> {t.ten}</span></Button>
      : <Button size="sm" variant="secondary" onClick={() => void chay(() => moKhoaToChuc(token, t.id), `Đã mở khoá ${t.ten}.`)}>Mở khoá<span className="sr-only"> {t.ten}</span></Button> },
  ]

  return (
    <section style={{ display: 'grid', gap: 16, minWidth: 0 }} aria-labelledby="nen-tang-tieu-de" data-testid="nen-tang">
      <DauTrang tieuDe={<span id="nen-tang-tieu-de">Nền tảng</span>} phu={`${ds.length} tổ chức · ${dem('HOAT_DONG')} hoạt động · ${dem('BI_KHOA')} đã khoá`} />
      {so ? <KhoiSo so={[
        { nhan: 'Tổ chức hoạt động', giaTri: so.toChucTheoTrangThai.HOAT_DONG ?? 0, phu: `${so.toChucTheoTrangThai.BI_KHOA ?? 0} đã khoá` },
        { nhan: 'Tổ chức mới', giaTri: so.toChucMoi7Ngay, phu: `7 ngày · ${so.toChucMoi30Ngay} trong 30 ngày` },
        { nhan: 'Tài khoản mới', giaTri: so.taiKhoanMoi7Ngay, phu: `7 ngày · ${so.taiKhoanMoi30Ngay} trong 30 ngày` },
        { nhan: 'Tổ chức có đăng nhập', giaTri: so.toChucCoDangNhap7Ngay, phu: '7 ngày qua' },
      ]} /> : null}
      {loi ? <div role="alert"><ScreenNotice tone="urgent">{loi}</ScreenNotice></div> : null}
      {tin ? <Toast>{tin}</Toast> : null}
      {ds.length === 0 && !loi ? <EmptyState title="Chưa có tổ chức nào." /> : (
        <Card><DataTable rows={ds} columns={cot} getRowId={(t) => t.id} chips={chips} defaultChip="TAT_CA" timTheo={(t) => `${t.ten} ${t.ma}`} searchLabel="Tìm tên hoặc mã tổ chức" noun="tổ chức" pageSize={10} rowLabel={(t) => t.ten} /></Card>
      )}
      {khoa ? <ConfirmDialog title={`Khoá tổ chức ${khoa.ten}?`} variant="danger" confirmLabel="Khoá tổ chức"
        consequence={<>Toàn bộ {Object.values(khoa.thanhVienTheoVai).reduce((a, b) => a + b, 0)} thành viên <strong>không vào được</strong> cho tới khi mở khoá.
          <label className="field" style={{ display: 'block', marginTop: 12 }}><span className="label">Lý do khoá</span><input className="input" aria-label="Lý do khoá" aria-invalid={loiKhoa ? true : undefined} value={lyDo} onChange={(e) => { setLyDo(e.target.value); if (loiKhoa) setLoiKhoa(null) }} /></label>
          {loiKhoa ? <p role="alert" style={{ margin: '6px 0 0', color: 'var(--ma-urgent)', font: 'var(--ma-text-body-sm)' }}>{loiKhoa}</p> : null}</>}
        onCancel={() => { setKhoa(null); setLoiKhoa(null) }} onConfirm={() => { if (!lyDo.trim()) { setLoiKhoa('Vui lòng nhập lý do khoá tổ chức.'); return } const t = khoa; setKhoa(null); setLoiKhoa(null); void chay(() => khoaToChuc(token, t.id, lyDo.trim()), `Đã khoá ${t.ten}.`) }} /> : null}
    </section>
  )
}
