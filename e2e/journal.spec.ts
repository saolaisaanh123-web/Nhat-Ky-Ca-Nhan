import { readFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'
import { test, expect } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Dùng trên thiết bị' }).click()
  await expect(page.getByRole('heading', { name: 'Nhật ký hôm nay' })).toBeVisible()
})

test('lưu nháp, đính ảnh, sửa, xóa, khôi phục', async ({ page }) => {
  await page.getByRole('button', { name: 'Thêm bài' }).click()
  await page.getByLabel('Tiêu đề').fill('Đường về nhà')
  await page.getByLabel('Nội dung').fill('Một ngày bình yên.')
  await expect(page.getByText('Đã lưu bản nháp trên thiết bị')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Thêm bài' }).click()
  await expect(page.getByLabel('Nội dung')).toHaveValue('Một ngày bình yên.')
  await page.locator('input[type=file]').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64'),
  })
  await expect(page.getByRole('img', { name: 'Ảnh đính kèm bài viết' })).toBeVisible()
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  await expect(page.getByRole('img', { name: 'Ảnh đính kèm bài viết' })).toBeVisible()
  await page.getByLabel('Nội dung').fill('Đã cập nhật bài.')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await expect(page.getByText('Đã cập nhật bài.')).toBeVisible()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Chuyển vào thùng rác' }).click()
  await expect(page.getByText('Hôm nay có điều gì bạn muốn nhớ?')).toBeVisible()
  await page.getByRole('button', { name: 'Lịch', exact: true }).click()
  await page.getByRole('button', { name: 'Thùng rác' }).click()
  await page.getByRole('button', { name: 'Khôi phục' }).click()
  await page.getByRole('button', { name: 'Bài viết', exact: true }).click()
  await page.getByLabel('Tìm bài viết').fill('duong ve nha')
  await expect(page.getByText('Đường về nhà')).toBeVisible()
})

test('chỉ số và thói quen phản ánh thao tác thật và không tràn màn hình', async ({ page }) => {
  await page.getByRole('button', { name: 'Rất vui' }).click()
  await page.getByRole('button', { name: '+5', exact: true }).click()
  await page.getByRole('button', { name: 'Thêm thói quen' }).click()
  await page.getByLabel('Tên thói quen').fill('Đọc sách')
  await page.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(page.getByText('Đọc sách')).toBeVisible()
  await page.getByRole('button', { name: 'Trang chủ' }).click()
  await page.getByRole('checkbox', { name: 'Đọc sách' }).check()
  await expect(page.getByText('1/1 hoàn thành')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Thói quen hôm nay' })).toHaveAttribute('aria-busy', 'false')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Rất vui' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('1/1 hoàn thành')).toBeVisible()
  await expect(page.getByText('5 cái', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('lưu sticker, chỉnh vị trí và giữ sticker trong bài sau khi xóa thư viện', async ({ page }) => {
  await page.getByRole('button', { name: 'Cá nhân', exact: true }).click()
  await page.getByLabel('Chọn ảnh sticker', { exact: true }).setInputFiles({
    name: 'sticker.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64'),
  })
  await expect(page.getByRole('img', { name: 'Xem trước sticker' })).toBeVisible()
  await page.getByLabel('Tên sticker (tùy chọn)').fill('Hoa nhỏ')
  await page.getByRole('button', { name: 'Lưu sticker' }).click()
  await page.getByRole('combobox', { name: 'Nhật ký', exact: true }).selectOption({ label: 'Hoa nhỏ' })
  await page.reload()
  await expect(page.locator('.journal-sticker img')).toBeVisible()
  await page.getByRole('button', { name: 'Thêm bài', exact: true }).click()
  await page.getByLabel('Tiêu đề').fill('Bài có sticker')
  await page.getByLabel('Dán sticker').selectOption({ label: 'Hoa nhỏ' })
  const piece = page.getByRole('button', { name: 'Sticker 1' })
  await piece.press('ArrowRight')
  await expect(piece).toHaveCSS('left', /px$/)
  await page.getByLabel('Cỡ sticker').fill('40')
  await page.getByRole('button', { name: 'Lưu bài', exact: true }).click()
  await page.getByRole('button', { name: 'Cá nhân', exact: true }).click()
  page.once('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Xóa sticker' }).click()
  await expect(page.getByRole('button', { name: 'Xóa sticker' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Trang chủ' }).click()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  await expect(piece.locator('img')).toBeVisible()
  expect(await piece.evaluate(element => element.style.left)).toBe('52%')
  expect(await piece.evaluate(element => element.style.width)).toBe('40%')
})

test('ghi chi tiêu theo ngày, sửa và hoàn tác set chống đẩy', async ({ page }) => {
  await page.getByRole('button', { name: /Số tiền đã chi hôm nay/ }).click()
  await page.getByLabel('Số tiền (VND)').fill('45000')
  await page.getByLabel('Ghi chú', { exact: true }).fill('Cà phê')
  await page.getByRole('button', { name: 'Thêm khoản chi' }).click()
  await expect(page.getByText('45.000 ₫ · Cà phê')).toBeVisible()
  await page.getByRole('button', { name: '+10', exact: true }).click()
  await page.getByLabel('Set 1', { exact: true }).fill('12')
  await page.getByRole('button', { name: 'Sửa set' }).click()
  await expect(page.getByText('12 cái', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: 'Hoàn tác set cuối' }).click()
  await expect(page.getByLabel('Set 1', { exact: true })).toHaveCount(0)
  await page.getByLabel('Ngày theo dõi').fill('2020-01-01')
  await expect(page.getByText('45.000 ₫ · Cà phê')).toHaveCount(0)
  await page.getByRole('button', { name: 'Quay lại', exact: true }).click()
  await expect(page.getByRole('button', { name: /Số tiền đã chi hôm nay/ })).toContainText('45.000 ₫')
})

test('ghi nhanh, định dạng, lịch và ô cảm xúc liên kết với bài', async ({ page }) => {
  await page.getByRole('button', { name: 'Thêm ghi chép' }).click()
  await page.getByLabel('Nội dung ghi nhanh').fill('Gặp bạn #banbe')
  await page.getByRole('button', { name: 'Lưu ghi nhanh' }).click()
  await page.getByRole('button', { name: 'Đưa vào nhật ký' }).click()
  await expect(page.getByRole('textbox', { name: 'Nội dung', exact: true })).toHaveValue('Gặp bạn #banbe')
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Một buổi gặp')
  await page.getByRole('textbox', { name: 'Nội dung', exact: true }).focus()
  await page.keyboard.press('Control+a')
  await page.getByRole('button', { name: 'Đậm', exact: true }).click()
  await page.getByRole('button', { name: 'Xem trước' }).click()
  await expect(page.locator('.journal-preview strong')).toHaveText('Gặp bạn #banbe')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('button', { name: 'Rất vui', exact: true }).click()
  await page.getByRole('button', { name: 'Phân tích', exact: true }).click()
  await page.getByRole('button', { name: /, Rất vui$/ }).click()
  await expect(page.getByRole('heading', { name: 'Lịch nhật ký' })).toBeVisible()
  await expect(page.getByText('Một buổi gặp')).toBeVisible()
})

test('khôi phục bài từ JSON và thư tương lai vẫn được giữ kín', async ({ page }) => {
  await page.getByRole('button', { name: 'Cá nhân', exact: true }).click()
  await page.getByLabel('Loại ghi chép').selectOption('letter')
  await page.getByLabel('Tiêu đề ký ức').fill('Gửi tôi')
  await page.getByLabel('Bạn muốn nhắn gì tới mình trong tương lai?').fill('Nội dung chưa tới hạn')
  await page.getByLabel('Ngày mở thư').fill('2099-12-31')
  await page.locator('form').getByRole('button', { name: 'Thêm ghi chép', exact: true }).click()
  await expect(page.getByText('Mở vào 2099-12-31.', { exact: false })).toBeVisible()
  await expect(page.getByText('Nội dung chưa tới hạn', { exact: true })).toHaveCount(0)
  page.once('dialog', dialog => dialog.accept())
  await page.getByLabel('Nhập bản sao JSON').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      format: 'the-archive-journal-v1',
      entries: [{ day: '2024-01-05', title: 'Bài đã sao lưu', body: 'Một đoạn nhật ký', image: null }],
    })),
  })
  await expect(page.getByText('Đã nhập 1 bài')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất JSON' }).click()
  expect((await download).suggestedFilename()).toBe('the-archive.json')
  await page.getByRole('button', { name: 'Lịch', exact: true }).click()
  await expect(page.getByText('Bài đã sao lưu')).toBeVisible()
})

test('mở lại PWA khi ngoại tuyến và vẫn lưu được bài trên thiết bị', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByText(/Đang ngoại tuyến/)).toBeVisible()
  await page.getByRole('button', { name: 'Thêm bài', exact: true }).click()
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Bài hôm mất mạng')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await expect(page.getByText('Bài hôm mất mạng')).toBeVisible()
})

test('bản tiếng Anh được lưu riêng và có thể đổi chế độ đọc', async ({ page }) => {
  await page.getByRole('button', { name: 'Thêm bài', exact: true }).click()
  await page.getByRole('textbox', { name: 'Tiêu đề', exact: true }).fill('Một ngày yên')
  await page.getByRole('textbox', { name: 'Nội dung', exact: true }).fill('Hôm nay tôi viết nhật ký.')
  await page.getByRole('button', { name: 'Lưu bài', exact: true }).click()
  await page.getByRole('button', { name: 'Lịch', exact: true }).click()
  await page.getByRole('button', { name: 'Mở bài', exact: true }).click()
  await page.getByRole('button', { name: 'Bản tiếng Anh của bài đã lưu' }).click()
  const english = page.locator('#english-journal')
  await english.getByRole('textbox', { name: 'Bản tiếng Anh', exact: true }).fill('Today I wrote in my journal.')
  await english.getByRole('button', { name: 'Lưu bản tiếng Anh', exact: true }).click()
  await expect(english.getByRole('status')).toHaveText('Đã lưu bản tiếng Anh')
  await expect(english.locator('p[lang=vi]')).toHaveText('Hôm nay tôi viết nhật ký.')
  await english.getByRole('button', { name: 'Tiếng Anh', exact: true }).click()
  await expect(english.locator('p[lang=vi]')).toHaveCount(0)
  await expect(english.locator('p[lang=en]')).toHaveText('Today I wrote in my journal.')
  await english.getByRole('button', { name: 'Tiếng Việt', exact: true }).click()
  await expect(english.locator('p[lang=vi]')).toHaveText('Hôm nay tôi viết nhật ký.')
})

test('xem lại và đưa bản cũ vào bản nháp trước khi lưu', async ({ page }) => {
  await page.getByRole('button', { name: 'Thêm bài', exact: true }).click()
  await page.getByRole('textbox', { name: 'Tiêu đề' }).fill('Bài có lịch sử')
  await page.getByRole('textbox', { name: 'Nội dung' }).fill('Nội dung cũ.')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('button', { name: 'Lịch', exact: true }).click()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  await page.getByRole('textbox', { name: 'Nội dung' }).fill('Nội dung mới.')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  const body = page.getByRole('textbox', { name: 'Nội dung' })
  await page.getByRole('button', { name: 'Xem phiên bản' }).click()
  await expect(page.getByText('Nội dung cũ.', { exact: true })).toBeVisible()
  await expect(body).toHaveValue('Nội dung mới.')
  await page.getByRole('button', { name: 'Đưa vào bản nháp' }).click()
  await expect(body).toHaveValue('Nội dung cũ.')
  await page.getByRole('button', { name: 'Lưu bài' }).click()
  await page.getByRole('button', { name: 'Mở bài' }).click()
  await expect(body).toHaveValue('Nội dung cũ.')
})

test('sao lưu ZIP và nhập lại hai lần không nhân bản bài', async ({ page, browser }) => {
  await page.getByRole('button', { name: 'Thêm bài', exact: true }).click()
  await page.getByRole('textbox', { name: 'Tiêu đề', exact: true }).fill('Bản sao ZIP')
  const image = {
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64'),
  }
  await page.locator('input[type=file]').setInputFiles(image)
  await expect(page.getByRole('img', { name: 'Ảnh đính kèm bài viết' })).toBeVisible()
  await page.getByRole('button', { name: 'Lưu bài', exact: true }).click()
  await page.getByRole('button', { name: 'Cá nhân', exact: true }).click()
  await page.getByLabel('Chọn ảnh sticker', { exact: true }).setInputFiles(image)
  await page.getByRole('button', { name: 'Lưu sticker' }).click()
  await expect(page.getByRole('button', { name: 'Xóa sticker' })).toBeEnabled()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Sao lưu ngay' }).click()
  const file = await (await download).path()
  expect(file).toBeTruthy()
  const paths = Object.keys(unzipSync(await readFile(file!)))
  expect(paths).toEqual(expect.arrayContaining(['archive.json', expect.stringMatching(/^images\//), expect.stringMatching(/^stickers\//)]))
  const input = page.getByLabel('Nhập bản sao ZIP')
  for (let repeat = 0; repeat < 2; repeat++) {
    page.once('dialog', dialog => dialog.accept())
    await input.setInputFiles(file!)
    await expect(page.getByText('Đã nhập 0 bài từ ZIP')).toBeVisible()
  }
  await page.getByRole('button', { name: 'Lịch', exact: true }).click()
  await expect(page.getByText('Bản sao ZIP', { exact: true })).toHaveCount(1)
  const fresh = await browser.newPage()
  try {
    await fresh.goto(page.url())
    await fresh.getByRole('button', { name: 'Dùng trên thiết bị' }).click()
    await fresh.getByRole('button', { name: 'Cá nhân', exact: true }).click()
    fresh.once('dialog', dialog => dialog.accept())
    await fresh.getByLabel('Nhập bản sao ZIP').setInputFiles(file!)
    await expect(fresh.getByText('Đã nhập 1 bài từ ZIP')).toBeVisible()
    await expect(fresh.getByRole('button', { name: 'Xóa sticker' })).toBeVisible()
    await fresh.getByRole('button', { name: 'Lịch', exact: true }).click()
    await fresh.getByRole('button', { name: 'Mở bài' }).click()
    await expect(fresh.getByRole('img', { name: 'Ảnh đính kèm bài viết' })).toBeVisible()
  } finally { await fresh.close() }

})

test('chuyển HEIC cục bộ và thu nhỏ ảnh sticker dưới CSP production', async ({ page }) => {
  await page.getByRole('button', { name: 'Cá nhân', exact: true }).click()
  await page.getByLabel('Chọn ảnh sticker', { exact: true }).setInputFiles({
    name: 'sticker.heic',
    mimeType: 'image/heic',
    buffer: await readFile(new URL('./fixtures/sticker.heic', import.meta.url)),
  })
  const preview = page.getByRole('img', { name: 'Xem trước sticker' })
  await expect(preview).toBeVisible()
  await expect.poll(() => preview.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight])).toEqual([512, 256])
})
