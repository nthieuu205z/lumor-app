// Chạy: node --test scripts/demo-dieu-khien/ngay-dich.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const html = fs.readFileSync(path.resolve(__dirname, '../../backend/src/main/resources/dieu-khien/index.html'), 'utf8')
const m = html.match(/\/\/ <ngay-dich>([\s\S]*?)\/\/ <\/ngay-dich>/)
const ctx = {}
if (m) vm.runInNewContext(m[1] + '\nthis.congNgay = congNgay; this.ngayDich = ngayDich', ctx)

test('khối ngayDich có trong index.html', () => assert.ok(m, 'thiếu // <ngay-dich>'))

test('+1 ngày, +1 tuần', () => {
  assert.equal(ctx.ngayDich('2026-12-12', 'ngay'), '2026-12-13')
  assert.equal(ctx.ngayDich('2026-12-28', 'tuan'), '2027-01-04')
})

test('Tới ngày 25: chưa qua 25 thì tháng này, qua 25 thì tháng sau, đúng 25 thì ≤ hiện tại', () => {
  assert.equal(ctx.ngayDich('2026-12-12', 'toi25'), '2026-12-25')
  assert.equal(ctx.ngayDich('2026-12-26', 'toi25'), '2027-01-25')
  assert.equal(ctx.ngayDich('2026-12-25', 'toi25'), '2026-12-25')
})

test('Tới ngày 5 / 10 tháng sau, qua năm', () => {
  assert.equal(ctx.ngayDich('2026-12-12', 'thang5'), '2027-01-05')
  assert.equal(ctx.ngayDich('2026-01-31', 'thang10'), '2026-02-10')
  assert.equal(ctx.ngayDich('2026-03-01', 'thang5'), '2026-04-05')
})
