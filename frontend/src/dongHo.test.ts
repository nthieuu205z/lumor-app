import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchPhien } from './api'
import { bayGio, datSoNgayLech, homNayIso } from './dongHo'
import { layMenuTheoVaiTro } from './roleNavigation'

const GOC = join(__dirname)
const tep = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? tep(join(d, f)) : [join(d, f)]))

describe('dongHo', () => {
  afterEach(() => {
    datSoNgayLech(0)
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('bayGio và homNayIso lệch đúng soNgayLech ngày', () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-12-12T03:00:00Z')
    expect(homNayIso()).toBe('2026-12-12')

    datSoNgayLech(13)
    expect(homNayIso()).toBe('2026-12-25')
    expect(bayGio().getTime()).toBe(Date.parse('2026-12-25T03:00:00Z'))
  })

  it('fetchPhien nạp soNgayLech từ /api/auth/me trước khi trả', async () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-12-12T03:00:00Z')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            taiKhoan: { id: 1, hoTen: 'QL A', email: null, soDienThoai: '0981000020' },
            dangChon: { nguoiDungId: 2, vaiTro: 'QUAN_LY', toChuc: { id: 10, ten: 'Hộp 1' } },
            soNgayLech: 13,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    const me = await fetchPhien('token-hop-1')
    expect(me.soNgayLech).toBe(13)
    expect(homNayIso()).toBe('2026-12-25')
  })

  it('roleNavigation dựng nhãn Tháng theo bayGio() sau khi đặt độ lệch', () => {
    vi.useFakeTimers()
    vi.setSystemTime('2026-12-12T03:00:00Z')
    datSoNgayLech(25)
    const thang = layMenuTheoVaiTro('QUAN_LY').find((m) => m.duongDan === '/chu-ky')
    expect(thang?.nhan).toBe('Tháng 1')
  })

  it('không chỗ mới tự lấy giờ (so với gio-truc-tiep.txt)', () => {
    const that = tep(GOC)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !f.endsWith('dongHo.ts'))
      .flatMap((f) =>
        readFileSync(f, 'utf8')
          .split('\n')
          .flatMap((d) =>
            (d.match(/new Date\(\)|Date\.now\(\)/g) ?? []).map(
              (m) => `${relative(GOC, f).replaceAll('\\', '/')} ${m}`,
            ),
          ),
      )
      .sort()
    const choPhep = readFileSync(join(GOC, 'gio-truc-tiep.txt'), 'utf8')
      .split('\n')
      .map((d) => d.split('#')[0].trim())
      .filter(Boolean)
      .sort()
    expect(that).toEqual(choPhep)
  })
})
