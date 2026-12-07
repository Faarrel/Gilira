import { expect, test, type Browser, type Page } from '@playwright/test';
import { E2E } from './konstanta.ts';

// Well under the 10 s polling fallback: passing proves the update came over SSE.
const REALTIME = { timeout: 3000 };

/** Each role gets its own browser context, so cookies and storage stay apart. */
const halamanBaru = async (browser: Browser) => (await browser.newContext()).newPage();

async function masuk(halaman: Page, tujuan: string, username: string) {
  await halaman.goto(tujuan);
  await expect(halaman).toHaveURL(/\/contoh\/masuk$/);
  await halaman.getByLabel('Username atau email').fill(username);
  await halaman.getByLabel('Password').fill(E2E.password);
  await halaman.getByRole('button', { name: 'Masuk' }).click();
}

test('ambil tiket, operator memanggil, monitor dan tiket berubah seketika', async ({ browser }) => {
  // Visitor takes a number.
  const pengunjung = await halamanBaru(browser);
  await pengunjung.goto('/');
  await expect(pengunjung).toHaveURL(/\/contoh\/$/);
  // Each layanan has its own short address (from its QR); the old numeric one leads there.
  await pengunjung.goto('/contoh/layanan/1');
  await expect(pengunjung).toHaveURL(/\/contoh\/pendaftaran$/);
  await expect(pengunjung.getByRole('heading', { name: 'Pendaftaran' })).toBeVisible();
  await pengunjung.getByRole('button', { name: 'Ambil nomor antrian' }).click();
  await expect(pengunjung).toHaveURL(/\/contoh\/tiket\/[a-z2-9]{10}$/);
  await expect(pengunjung.getByText('A001', { exact: true })).toBeVisible();
  await expect(pengunjung.locator('#status')).toHaveText('Menunggu');

  // TV monitor, unlocked with its start button.
  const monitor = await halamanBaru(browser);
  await monitor.goto(`/contoh/monitor/${E2E.tokenMonitor}`);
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
  await masuk(operator, '/contoh/operator', E2E.operator);
  await expect(operator).toHaveURL(/\/contoh\/operator$/);
  await operator.getByRole('button', { name: 'Loket 1' }).click();
  await expect(operator.getByRole('heading', { name: 'Antrian menunggu (1)' })).toBeVisible();

  // Call: the monitor and the visitor's ticket update without a reload.
  await operator.keyboard.press('n');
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
  await masuk(admin, '/contoh/admin', E2E.username);
  await expect(admin).toHaveURL(/\/contoh\/admin$/);
  await admin.goto('/contoh/operator');
  await expect(admin).toHaveURL(/\/contoh\/admin$/); // sent back to their own area

  await admin.goto('/contoh/admin/monitor');
  await admin.getByLabel('Teks berjalan').fill('Pengumuman dari admin');
  await admin.getByRole('button', { name: 'Simpan' }).click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(monitor.locator('#berjalan')).toHaveText('Pengumuman dari admin', REALTIME);

  await admin.goto('/contoh/admin/pengaturan');
  await admin.getByLabel('Nama', { exact: true }).fill('Klinik E2E');
  await admin.getByRole('button', { name: 'Simpan' }).click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(monitor.locator('#nama')).toHaveText('Klinik E2E', REALTIME);
  await expect(monitor.locator('#kode')).toHaveText('A001'); // still the same page

  // Manual close stops new numbers at once, whatever the opening hours say, and an open
  // registration page follows by itself.
  await pengunjung.goto('/contoh/pendaftaran');
  await expect(pengunjung.getByRole('button', { name: 'Ambil nomor antrian' })).toBeVisible();
  await admin.goto('/contoh/admin');
  await admin.getByLabel('Tutup sekarang').check();
  await admin.getByRole('button', { name: 'Simpan' }).first().click();
  await expect(admin.getByRole('status')).toHaveText('Perubahan disimpan.');
  await expect(pengunjung.getByText('Pendaftaran sedang ditutup oleh petugas.')).toBeVisible(
    REALTIME,
  );
});
