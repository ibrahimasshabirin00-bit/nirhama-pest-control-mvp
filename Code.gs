/**
 * Nirhama Digital MVP v1.0 — Google Apps Script Backend
 *
 * CARA SETUP CEPAT:
 * 1. Buat Google Sheets baru -> klik Extensions > Apps Script.
 * 2. Hapus kode bawaan, tempel seluruh kode ini, lalu klik Save.
 * 3. Jalankan fungsi `setupNirhamaDatabase` SEKALI untuk membuat sheet & header otomatis.
 * 4. Klik Deploy > New deployment > Type: Web app.
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin Web App URL lalu tempel ke variabel `SCRIPT_URL` di `assets/js/app.js`.
 */

const SHEET_ORDERS = 'Master_Orders';
const SHEET_METRICS = 'Dashboard_Metrics';

const HEADERS = [
  'Timestamp',
  'Order_ID',
  'Nama',
  'No_HP',
  'Tipe_Properti',
  'Jenis_Hama',
  'Luas_M2',
  'Paket',
  'Preferensi_Bayar',
  'Tanggal_Survei',
  'Sesi_Survei',
  'Alamat',
  'Estimasi_Awal',
  'Status_Order',
  'Status_Bayar',
  'Link_Laporan_Survei',
  'Link_Kontrak',
  'Link_Laporan_Treatment',
  'Catatan_Teknisi'
];

/**
 * Jalankan fungsi ini SEKALI dari editor Apps Script untuk menyiapkan struktur database.
 */
function setupNirhamaDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // 1. Setup Master_Orders
  let sheet = ss.getSheetByName(SHEET_ORDERS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_ORDERS);
  }
  sheet.clear();
  sheet.appendRow(HEADERS);

  // Styling header & freeze row
  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  headerRange.setBackground('#064E3B').setFontColor('#FFFFFF').setFontWeight('bold');
  sheet.setFrozenRows(1);

  // Dropdown validasi untuk kolom Status_Order (Kolom N = 14)
  const statuses = [
    'SURVEY_REQUESTED',
    'SURVEY_SCHEDULED',
    'SURVEY_COMPLETED',
    'CONTRACT_SIGNED',
    'AWAITING_PAYMENT_PRE',
    'TREATMENT_SCHEDULED',
    'TREATMENT_COMPLETED_UNPAID',
    'REPORT_PUBLISHED_CLOSED'
  ];
  const statusRule = SpreadsheetApp.newDataValidation().requireValueInList(statuses, true).build();
  sheet.getRange(2, 14, 500, 1).setDataValidation(statusRule);

  // Tambahkan 2 data sampel agar Portal Cek Laporan bisa langsung dites saat Live Demo
  sheet.appendRow([
    new Date(),
    'NRH-2612-0001',
    'Hendra Wijaya (Klinik Mitra)',
    "'081234564589",
    'Komersial (B2B)',
    'Tikus (Rodent), Kecoa',
    350,
    'Contract Monthly',
    'Pasca-Treatment (TOP H+7 / B2B)',
    '2026-12-05',
    'Pagi (09:00 - 12:00 WITA)',
    'Jl. Raya Batulicin No. 12, Tanah Bumbu',
    'Rp 1.800.000 - Rp 2.400.000',
    'REPORT_PUBLISHED_CLOSED',
    'LUNAS (Pasca-Treatment Terverifikasi)',
    '#sample-survey',
    '',
    '#sample-treatment',
    'Treatment selesai sesuai SOP. Area gudang & dapur telah dipasang baiting station.'
  ]);

  sheet.appendRow([
    new Date(),
    'NRH-2612-0002',
    'Rina Kusuma',
    "'085299887721",
    'Residensial (B2C)',
    'Rayap',
    120,
    'One Time Treatment',
    'Pasca-Kontrak (DP 30% + Lunas H+7)',
    '2026-12-10',
    'Siang (13:00 - 16:00 WITA)',
    'Perumahan Bersujud Blok B4, Simpang Empat',
    'Rp 650.000 - Rp 900.000',
    'TREATMENT_SCHEDULED',
    'DP 30% TERVERIFIKASI',
    '#sample-survey',
    '',
    '',
    'Kontrak disetujui. Jadwal injeksi anti-rayap ditetapkan H+2.'
  ]);

  // 2. Setup Dashboard_Metrics
  let metrics = ss.getSheetByName(SHEET_METRICS);
  if (!metrics) {
    metrics = ss.insertSheet(SHEET_METRICS);
  }
  metrics.clear();
  const metricRows = [
    ['Metrik MVP Nirhama Digital', 'Nilai'],
    ['Total Booking Masuk', '=COUNTA(Master_Orders!B2:B)'],
    ['Segmen Komersial (B2B)', '=COUNTIF(Master_Orders!E2:E, "Komersial (B2B)")'],
    ['Segmen Residensial (B2C)', '=COUNTIF(Master_Orders!E2:E, "Residensial (B2C)")'],
    ['Paket Contract Monthly', '=COUNTIF(Master_Orders!H2:H, "Contract Monthly")'],
    ['Paket One Time Treatment', '=COUNTIF(Master_Orders!H2:H, "One Time Treatment")'],
    ['Laporan Treatment Terbit (Closed)', '=COUNTIF(Master_Orders!N2:N, "REPORT_PUBLISHED_CLOSED")']
  ];
  metrics.getRange(1, 1, metricRows.length, 2).setValues(metricRows);
  metrics.getRange(1, 1, 1, 2).setBackground('#0F172A').setFontColor('#FFFFFF').setFontWeight('bold');
  metrics.autoResizeColumns(1, 2);
}

/**
 * Endpoint POST: Menerima submit Form Booking Survei dari Landing Page
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_ORDERS);
    if (!sheet) {
      return jsonResponse({ status: 'error', message: 'Sheet Master_Orders belum disiapkan. Jalankan setupNirhamaDatabase terlebih dahulu.' });
    }

    const data = JSON.parse(e.postData.contents);
    if (!data.nama || !data.no_hp || !data.luas_m2 || !data.jenis_hama) {
      return jsonResponse({ status: 'error', message: 'Field wajib belum lengkap.' });
    }

    const now = new Date();
    const ym = Utilities.formatDate(now, 'Asia/Makassar', 'yyMM');
    const nextSeq = Math.max(1, sheet.getLastRow());
    const orderId = `NRH-${ym}-${String(nextSeq).padStart(4, '0')}`;

    const cleanPhone = String(data.no_hp).replace(/\D/g, '');

    sheet.appendRow([
      now,
      orderId,
      String(data.nama).trim(),
      "'" + cleanPhone, // Prefix apostrof menjaga angka 0 di awal nomor HP
      data.tipe_properti || '',
      data.jenis_hama || '',
      Number(data.luas_m2) || 0,
      data.paket || '',
      data.preferensi_bayar || '',
      data.tanggal_survei || '',
      data.sesi_survei || '',
      data.alamat || '',
      data.estimasi_awal || '',
      'SURVEY_REQUESTED',
      'PENDING',
      '',
      '',
      '',
      'Booking diterima otomatis dari web. Menunggu konfirmasi jadwal oleh admin.'
    ]);

    return jsonResponse({ status: 'success', order_id: orderId });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Endpoint GET: Melayani Portal Cek Status & Laporan Treatment
 * Membutuhkan verifikasi ganda ringan: Order ID + 4 Digit Terakhir No. HP
 */
function doGet(e) {
  try {
    const orderId = String((e.parameter && e.parameter.order_id) || '').trim().toUpperCase();
    const last4 = String((e.parameter && e.parameter.last4) || '').replace(/\D/g, '');

    if (!orderId || last4.length !== 4) {
      return jsonResponse({ status: 'error', message: 'Parameter order_id dan last4 (4 digit) wajib diisi.' });
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_ORDERS);
    if (!sheet) {
      return jsonResponse({ status: 'error', message: 'Database belum diinisialisasi.' });
    }

    const rows = sheet.getDataRange().getValues();
    for (let i = 1; i < rows.length; i++) {
      const rowOrderId = String(rows[i][1]).trim().toUpperCase();
      const rowPhone = String(rows[i][3]).replace(/\D/g, '');

      if (rowOrderId === orderId && rowPhone.endsWith(last4)) {
        const rawDate = rows[i][9];
        const formattedDate = rawDate instanceof Date
          ? Utilities.formatDate(rawDate, 'Asia/Makassar', 'yyyy-MM-dd')
          : String(rawDate || '');

        return jsonResponse({
          status: 'success',
          data: {
            order_id: rowOrderId,
            nama: rows[i][2],
            tipe_properti: rows[i][4],
            jenis_hama: rows[i][5],
            luas_m2: rows[i][6],
            paket: rows[i][7],
            preferensi_bayar: rows[i][8],
            tanggal_survei: formattedDate,
            sesi_survei: rows[i][10],
            status_order: rows[i][13],
            status_bayar: rows[i][14],
            link_laporan_survei: rows[i][15],
            link_laporan_treatment: rows[i][17],
            catatan_teknisi: rows[i][18]
          }
        });
      }
    }

    return jsonResponse({ status: 'not_found', message: 'Data tidak ditemukan.' });
  } catch (err) {
    return jsonResponse({ status: 'error', message: err.toString() });
  }
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
