import { expect, test, type Browser, type Page } from '@playwright/test';
import { E2E } from './konstanta.ts';

// Well under the 10 s polling fallback: passing proves the update came over SSE.
const REALTIME = { timeout: 3000 };

/** Each role gets its own browser context, so cookies and storage stay apart. */
const halamanBaru = async (browser: Browser) => (await browser.newContext()).newPage();

async function masuk(halaman: Page, tujuan: string, username: string) {
  await halaman.goto(tujuan);
  await expect(halaman).toHaveURL(/\/login$/);
  await halaman.getByLabel('Username atau email').fill(username);
  await halaman.getByLabel('Password').fill(E2E.password);
  await halaman.getByRole('button', { name: 'Masuk' }).click();
}

test('ambil tiket, operator memanggil, monitor dan tiket berubah seketika', async ({ browser }) => {
  // Visitor takes a number.
  const pengunjung = await halamanBaru(browser);
  // Each layanan has its own short address, straight under the root (from its QR).
  await pengunjung.goto('/pendaftaran');
  await expect(pengunjung.getByRole('heading', { name: 'Pendaftaran' })).toBeVisible();
  await pengunjung.getByRole('button', { name: 'Ambil nomor antrian' }).click();
  await expect(pengunjung).toHaveURL(/\/ticket\/[a-z2-9]{10}$/);
  await expect(pengunjung.getByText('A001', { exact: true })).toBeVisible();
  await expect(pengunjung.locator('#status')).toHaveText('Menunggu');

  // TV monitor, unlocked with its start button.
  const monitor = await halamanBaru(browser);
  await monitor.goto(`/monitor/${E2E.tokenMonitor}`);
  await monitor.getByRole('button', { name: 'Mulai' }).click();
  await expect(monitor.locator('#kode')).toHaveText('–');
  // One card per counter, idle for now.
  await expect(monitor.locator('#daftar-loket li')).toHaveCount(2);
  await expect(monitor.locator('#daftar-loket li').first()).toContainText('Siap melayani');
  // The production CSP lets the service worker that caches the call clips register.
  await expect
    .poll(() =>
      monitor.evaluate(
        async () => !!(await navigator.serviceWorker.getRegistration(location.pathname))?.active,
      ),
    )
    .toBe(true);

  // Counter staff log in and land on the operator page; admins cannot call tickets.
  const operator = await halamanBaru(browser);
  await masuk(operator, '/operator', E2E.operator);
  await expect(operator).toHaveURL(/\/operator$/);
  // The account's own counter, no choice to make.
  await expect(operator.getByRole('heading', { name: 'Loket 1' })).toBeVisible();
  await expect(operator.getByRole('heading', { name: 'Antrian menunggu (1)' })).toBeVisible();

  // Call: the monitor and the visitor's ticket update without a reload.
  await operator.getByRole('button', { name: 'Panggil berikutnya' }).click();
  await expect(monitor.locator('#kode')).toHaveText('A001', REALTIME);
  await expect(monitor.locator('#loket')).toHaveText('Loket 1', REALTIME);
  await expect(monitor.locator('#daftar-loket li').first()).toContainText('A001', REALTIME);
  await expect(pengunjung.locator('#status')).toHaveText('Dipanggil', REALTIME);
  await expect(pengunjung.locator('#loket')).toHaveText('Silakan menuju Loket 1', REALTIME);
  await expect(pengunjung).toHaveTitle(/^Dipanggil! A001/, REALTIME);

  // Serve and finish.
  await operator.getByRole('button', { name: /Mulai layani/ }).click();
  await expect(pengunjung.locator('#status')).toHaveText('Sedang dilayani', REALTIME);
  await operator.getByRole('button', { name: /^Selesai/ }).click();
  await expect(pengunjung.locator('#status')).toHaveText('Selesai', REALTIME);
  await expect(operator.getByText('Belum ada tiket yang dipanggil.')).toBeVisible();
  // The last call stays on the TV until the next one.
  await expect(monitor.locator('#kode')).toHaveText('A001');

  // Admin settings reach the open TV without a reload or restart.
  const admin = await halamanBaru(browser);
  await masuk(admin, '/admin', E2E.username);
  await expect(admin).toHaveURL(/\/admin$/);
  await admin.goto('/operator');
  await expect(admin).toHaveURL(/\/admin$/); // sent back to their own area

  await admin.goto('/admin/devices');
  const teksBerjalan = admin.getByLabel('Teks berjalan');
  await teksBerjalan.fill('Pengumuman dari admin');
  await admin
    .locator('form[data-aksi="tampilan.simpan"]')
    .getByRole('button', { name: 'Simpan' })
    .click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(monitor.locator('#berjalan')).toHaveText('Pengumuman dari admin', REALTIME);

  await admin.goto('/admin/settings');
  await admin.getByLabel('Nama', { exact: true }).fill('Klinik E2E');
  await admin.getByRole('button', { name: 'Simpan' }).first().click(); // the identity form
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(monitor.locator('#nama')).toHaveText('Klinik E2E', REALTIME);
  await expect(monitor.locator('#kode')).toHaveText('A001'); // still the same page

  // Manual close stops new numbers at once, whatever the opening hours say, and an open
  // registration page follows by itself.
  await pengunjung.goto('/pendaftaran');
  await expect(pengunjung.getByRole('button', { name: 'Ambil nomor antrian' })).toBeVisible();
  await admin.goto('/admin/registration');
  // Requiring the rotating QR locks an open page at once: a shared link is no use.
  await admin.getByRole('switch').click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(pengunjung.getByText('Pindai QR di lokasi')).toBeVisible(REALTIME);
  await expect(pengunjung.getByRole('button', { name: 'Ambil nomor antrian' })).toBeHidden();
  await admin.getByRole('switch').click();
  await expect(admin.getByRole('switch')).not.toBeChecked();
  await expect(pengunjung.getByRole('button', { name: 'Ambil nomor antrian' })).toBeVisible(
    REALTIME,
  );
  await admin.getByLabel('Tutup sekarang').check();
  await admin.getByRole('button', { name: 'Simpan' }).first().click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(pengunjung.getByText('Pendaftaran sedang ditutup oleh petugas.')).toBeVisible(
    REALTIME,
  );

  // Logging out sits in the account menu and asks first.
  await admin.goto('/admin');
  await admin.getByLabel('Menu akun').click();
  await admin.getByRole('button', { name: 'Keluar' }).click();
  await expect(admin.getByRole('heading', { name: 'Keluar dari akun?' })).toBeVisible();
  await admin.getByRole('button', { name: 'Batal' }).click();
  await expect(admin).toHaveURL(/\/admin$/);
  await admin.getByLabel('Menu akun').click();
  await admin.getByRole('button', { name: 'Keluar' }).first().click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Keluar' }).click();
  await expect(admin).toHaveURL(/\/login$/);

  // Unknown addresses get the styled 404 page, not a bare error.
  const tidakAda = await pengunjung.goto('/alamat-yang-tidak-ada');
  expect(tidakAda?.status()).toBe(404);
  const judul = pengunjung.getByRole('heading', { name: 'Halaman tidak ditemukan' });
  await expect(judul).toBeVisible();
  expect(await judul.evaluate((h) => getComputedStyle(h).fontFamily)).toContain(
    'Plus Jakarta Sans',
  );
});
