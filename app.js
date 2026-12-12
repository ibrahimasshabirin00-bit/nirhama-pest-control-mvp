/**
 * Nirhama Digital MVP v1.0 — Frontend Controller
 * Menghubungkan Form Booking Survei & Portal Laporan Treatment ke Google Sheets via Apps Script.
 * Dilengkapi Mode Demo Lokal otomatis apabila SCRIPT_URL belum diisi.
 */

// =========================================================================
// KONFIGURASI BACKEND GOOGLE APPS SCRIPT
// Ganti string kosong di bawah ini dengan URL Web App hasil Deploy Apps Script Anda:
// Contoh: const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycb.../exec';
// =========================================================================
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzd8Rvlcnnao5kkFi4FB3Go88BHGC-u2KFVRuZbqk4D8RIx51wLiWd_vHftsPdhyyCF/exec';

const IS_LIVE_MODE = Boolean(SCRIPT_URL && SCRIPT_URL.startsWith('https://script.google.com/'));

// Seed data lokal untuk uji coba instan & demo offline sebelum terhubung ke Google Sheets
const DEMO_STORAGE_KEY = 'nirhama_mvp_demo_orders_v1';
const DEFAULT_DEMO_ORDERS = [
  {
    order_id: 'NRH-2612-0001',
    nama: 'Hendra Wijaya (RS / Klinik Mitra)',
    no_hp: '081234564589',
    tipe_properti: 'Komersial (B2B)',
    jenis_hama: 'Tikus (Rodent), Kecoa',
    luas_m2: 350,
    paket: 'Contract Monthly',
    preferensi_bayar: 'Pasca-Treatment (TOP H+7 / B2B)',
    tanggal_survei: '2026-12-05',
    sesi_survei: 'Pagi (09:00 - 12:00 WITA)',
    status_order: 'REPORT_PUBLISHED_CLOSED',
    status_bayar: 'LUNAS (Pasca-Treatment Terverifikasi)',
    link_laporan_survei: '#sample-survey',
    link_laporan_treatment: '#sample-treatment',
    catatan_teknisi: 'Treatment bulan ke-1 selesai. Ditemukan 2 jalur tikus di plafon gudang belakang; seluruh celah telah diberi umpan & direkomendasikan pemasangan wire mesh.'
  },
  {
    order_id: 'NRH-2612-0002',
    nama: 'Rina Kusuma',
    no_hp: '085299887721',
    tipe_properti: 'Residensial (B2C)',
    jenis_hama: 'Rayap',
    luas_m2: 120,
    paket: 'One Time Treatment',
    preferensi_bayar: 'Pasca-Kontrak (DP 30% + Lunas H+7)',
    tanggal_survei: '2026-12-10',
    sesi_survei: 'Siang (13:00 - 16:00 WITA)',
    status_order: 'TREATMENT_SCHEDULED',
    status_bayar: 'DP 30% TERVERIFIKASI (Pelunasan H+7 Pasca-Treatment)',
    link_laporan_survei: '#sample-survey',
    link_laporan_treatment: '',
    catatan_teknisi: 'Survei selesai dan kontrak disetujui. Jadwal eksekusi injeksi anti-rayap ditetapkan H+2 pukul 09:00 WITA.'
  }
];

function getDemoOrders() {
  try {
    const saved = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!saved) {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(DEFAULT_DEMO_ORDERS));
      return [...DEFAULT_DEMO_ORDERS];
    }
    return JSON.parse(saved);
  } catch (e) {
    return [...DEFAULT_DEMO_ORDERS];
  }
}

function saveDemoOrder(order) {
  const orders = getDemoOrders();
  orders.push(order);
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(orders));
  } catch (e) {
    // ignore storage quota errors
  }
}

// =========================================================================
// INISIALISASI HALAMAN
// =========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initConnectionBadge();
  initMinSurveyDate();
  bindEstimatorEvents();
  bindBookingForm();
  bindLookupForm();
  bindModals();
  updateEstimate();
});

function initConnectionBadge() {
  const badge = document.getElementById('connectionBadge');
  if (!badge) return;
  if (IS_LIVE_MODE) {
    badge.className = 'hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200';
    badge.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-500"></span> Terhubung Google Sheets';
  }
}

function initMinSurveyDate() {
  const dateInput = document.getElementById('tanggalSurvei');
  if (!dateInput) return;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const yyyy = tomorrow.getFullYear();
  const mm = String(tomorrow.getMonth() + 1).padStart(2, '0');
  const dd = String(tomorrow.getDate()).padStart(2, '0');
  const minDate = `${yyyy}-${mm}-${dd}`;
  dateInput.min = minDate;
  dateInput.value = minDate;
}

// =========================================================================
// KALKULATOR ESTIMASI BIAYA REAL-TIME & BUSINESS RULE PEMBAYARAN
// =========================================================================
function formatRupiah(num) {
  const rounded = Math.round(num / 50000) * 50000;
  return rounded > 0 ? 'Rp ' + rounded.toLocaleString('id-ID') : 'Rp 0';
}

function getSelectedPests() {
  return Array.from(document.querySelectorAll('input[name="jenis_hama"]:checked'));
}

function updateEstimate() {
  const propertiEl = document.querySelector('input[name="tipe_properti"]:checked');
  const properti = propertiEl ? propertiEl.value : 'Komersial (B2B)';
  const luas = Math.max(20, parseInt(document.getElementById('luasM2').value, 10) || 0);
  const paket = document.getElementById('paket').value;
  const preferensiBayar = document.getElementById('preferensiBayar').value;
  const selectedPests = getSelectedPests();

  // Business Rule Notice: B2C + Pasca-Treatment
  const ruleNotice = document.getElementById('paymentRuleNotice');
  if (properti.includes('Residensial') && preferensiBayar.includes('Pasca-Treatment')) {
    ruleNotice.classList.remove('hidden');
  } else {
    ruleNotice.classList.add('hidden');
  }

  // Update summary labels
  document.getElementById('estProperti').textContent = properti;
  document.getElementById('estLuas').textContent = `${luas.toLocaleString('id-ID')} m²`;
  document.getElementById('estPaket').textContent = paket;

  if (selectedPests.length === 0) {
    document.getElementById('estHama').textContent = 'Belum dipilih';
    document.getElementById('estHargaRange').textContent = 'Pilih jenis hama';
    return 'Belum dihitung';
  }

  const pestNames = selectedPests.map(el => el.value);
  document.getElementById('estHama').textContent = pestNames.join(', ');

  // Formula indikatif berbasis luas, kompleksitas hama, tipe properti, dan paket
  const baseMinimum = properti.includes('Komersial') ? 650000 : 450000;
  const ratePerM2 = properti.includes('Komersial') ? 4500 : 3500;
  let baseCost = Math.max(baseMinimum, luas * ratePerM2);

  // Pengali kompleksitas hama tertinggi + tambahan 12% per hama ekstra
  const multipliers = selectedPests.map(el => parseFloat(el.dataset.mult || '1.1'));
  const maxMult = Math.max(...multipliers);
  const extraPestFactor = 1 + (selectedPests.length - 1) * 0.12;
  let estimated = baseCost * maxMult * extraPestFactor;

  const unitLabel = document.getElementById('estUnitLabel');
  if (paket === 'Contract Monthly') {
    // Diskon efisiensi kontrak berkala ~10% dibanding one-time per kunjungan setara
    estimated = estimated * 0.92;
    unitLabel.textContent = 'Estimasi Kisaran Biaya / Bulan (2x Kunjungan)';
  } else {
    unitLabel.textContent = 'Estimasi Kisaran Biaya / Paket One Time';
  }

  const minPrice = Math.round((estimated * 0.9) / 50000) * 50000;
  const maxPrice = Math.round((estimated * 1.2) / 50000) * 50000;
  const rangeStr = `Rp ${minPrice.toLocaleString('id-ID')} - Rp ${maxPrice.toLocaleString('id-ID')}`;
  document.getElementById('estHargaRange').textContent = rangeStr;
  return rangeStr;
}

function bindEstimatorEvents() {
  document.querySelectorAll('input[name="tipe_properti"], input[name="jenis_hama"]').forEach(el => {
    el.addEventListener('change', () => {
      document.getElementById('pestError').classList.add('hidden');
      updateEstimate();
    });
  });

  ['luasM2', 'paket', 'preferensiBayar'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateEstimate);
    if (el) el.addEventListener('change', updateEstimate);
  });

  document.querySelectorAll('.area-preset').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('luasM2').value = btn.dataset.area;
      updateEstimate();
    });
  });
}

// =========================================================================
// SUBMIT BOOKING SURVEI -> GOOGLE SHEETS (ATAU DEMO MODE)
// =========================================================================
let lastCreatedOrder = null;

function bindBookingForm() {
  const form = document.getElementById('bookingForm');
  const errBanner = document.getElementById('formErrorBanner');
  const submitBtn = document.getElementById('submitBtn');
  const submitBtnText = document.getElementById('submitBtnText');
  const submitSpinner = document.getElementById('submitSpinner');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBanner.classList.add('hidden');

    const selectedPests = getSelectedPests();
    if (selectedPests.length === 0) {
      document.getElementById('pestError').classList.remove('hidden');
      showFormError('Harap pilih minimal satu jenis hama yang dikeluhkan.');
      return;
    }

    const nama = document.getElementById('nama').value.trim();
    const instansi = document.getElementById('instansi').value.trim();
    const rawHp = document.getElementById('noHp').value.replace(/\D/g, '');
    const luasM2 = parseInt(document.getElementById('luasM2').value, 10);
    const tanggalSurvei = document.getElementById('tanggalSurvei').value;
    const alamat = document.getElementById('alamat').value.trim();

    if (!nama || !alamat || !tanggalSurvei) {
      showFormError('Mohon lengkapi Nama, Tanggal Survei, dan Alamat properti.');
      return;
    }
    if (rawHp.length < 10 || rawHp.length > 14) {
      showFormError('Nomor HP / WhatsApp harus terdiri dari 10 hingga 14 digit angka.');
      return;
    }
    if (!luasM2 || luasM2 < 20) {
      showFormError('Luas bangunan minimal 20 m².');
      return;
    }

    const payload = {
      nama: instansi ? `${nama} (${instansi})` : nama,
      no_hp: rawHp,
      tipe_properti: document.querySelector('input[name="tipe_properti"]:checked').value,
      jenis_hama: selectedPests.map(el => el.value).join(', '),
      luas_m2: luasM2,
      paket: document.getElementById('paket').value,
      preferensi_bayar: document.getElementById('preferensiBayar').value,
      tanggal_survei: tanggalSurvei,
      sesi_survei: document.getElementById('sesiSurvei').value,
      alamat: alamat,
      estimasi_awal: updateEstimate()
    };

    // Loading state
    submitBtn.disabled = true;
    submitBtnText.textContent = 'Mengirim Booking Survei...';
    submitSpinner.classList.remove('hidden');

    try {
      let generatedOrderId = '';
      let modeNote = '';

      if (IS_LIVE_MODE) {
        // Gunakan Content-Type: text/plain untuk menghindari preflight CORS block pada Google Apps Script
        const response = await fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
        const result = await response.json();
        if (result.status !== 'success') {
          throw new Error(result.message || 'Gagal menyimpan data ke Google Sheets.');
        }
        generatedOrderId = result.order_id;
        modeNote = 'Data berhasil tersimpan real-time di Google Sheets Nirhama.';
      } else {
        // Simulasi jeda jaringan + simpan ke LocalStorage untuk demo lokal
        await new Promise(r => setTimeout(r, 600));
        const existing = getDemoOrders();
        const now = new Date();
        const ym = String(now.getFullYear()).slice(-2) + String(now.getMonth() + 1).padStart(2, '0');
        generatedOrderId = `NRH-${ym}-${String(existing.length + 1).padStart(4, '0')}`;
        saveDemoOrder({
          ...payload,
          order_id: generatedOrderId,
          status_order: 'SURVEY_REQUESTED',
          status_bayar: 'PENDING',
          link_laporan_survei: '',
          link_laporan_treatment: '',
          catatan_teknisi: 'Permintaan survei baru diterima via web. Tim admin akan mengonfirmasi jadwal teknisi maksimal 2 jam kerja.'
        });
        modeNote = 'Tersimpan di Mode Demo Lokal (pasang SCRIPT_URL di assets/js/app.js untuk sinkronisasi Google Sheets).';
      }

      lastCreatedOrder = {
        order_id: generatedOrderId,
        last4: rawHp.slice(-4)
      };

      document.getElementById('modalOrderId').textContent = generatedOrderId;
      document.getElementById('modalModeNote').textContent = modeNote;
      document.getElementById('confirmModal').classList.remove('hidden');
      form.reset();
      initMinSurveyDate();
      updateEstimate();
    } catch (err) {
      showFormError(`Terjadi kendala saat mengirim booking: ${err.message}`);
    } finally {
      submitBtn.disabled = false;
      submitBtnText.textContent = 'Kirim Booking Survei & Dapatkan Order ID';
      submitSpinner.classList.add('hidden');
    }
  });

  function showFormError(msg) {
    errBanner.textContent = msg;
    errBanner.classList.remove('hidden');
    errBanner.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

// =========================================================================
// PORTAL CEK STATUS & LAPORAN TREATMENT (READ-ONLY LOOKUP)
// =========================================================================
let activeOrderRecord = null;

function bindLookupForm() {
  const form = document.getElementById('lookupForm');
  const lookupBtn = document.getElementById('lookupBtn');
  const lookupBtnText = document.getElementById('lookupBtnText');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const orderId = document.getElementById('lookupOrderId').value.trim().toUpperCase();
    const last4 = document.getElementById('lookupLast4').value.replace(/\D/g, '');
    await executeLookup(orderId, last4);
  });

  document.querySelectorAll('.sample-lookup').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.sampleId;
      const last4 = btn.dataset.sampleLast4;
      document.getElementById('lookupOrderId').value = id;
      document.getElementById('lookupLast4').value = last4;
      executeLookup(id, last4);
    });
  });

  async function executeLookup(orderId, last4) {
    const errEl = document.getElementById('lookupError');
    const resEl = document.getElementById('lookupResult');
    errEl.classList.add('hidden');
    resEl.classList.add('hidden');

    if (!orderId || last4.length !== 4) {
      errEl.textContent = 'Masukkan Order ID yang valid dan tepat 4 digit terakhir nomor HP Anda.';
      errEl.classList.remove('hidden');
      return;
    }

    lookupBtn.disabled = true;
    lookupBtnText.textContent = 'Mencari...';

    try {
      let record = null;

      if (IS_LIVE_MODE) {
        const url = `${SCRIPT_URL}?order_id=${encodeURIComponent(orderId)}&last4=${encodeURIComponent(last4)}`;
        const response = await fetch(url);
        const result = await response.json();
        if (result.status === 'success' && result.data) {
          record = result.data;
        }
      } else {
        await new Promise(r => setTimeout(r, 300));
        const orders = getDemoOrders();
        record = orders.find(o =>
          String(o.order_id).toUpperCase() === orderId &&
          String(o.no_hp).replace(/\D/g, '').endsWith(last4)
        );
      }

      if (!record) {
        errEl.textContent = 'Data tidak ditemukan. Periksa kembali Order ID dan 4 digit terakhir nomor HP Anda.';
        errEl.classList.remove('hidden');
        return;
      }

      renderLookupResult(record);
    } catch (err) {
      errEl.textContent = `Gagal menghubungi server data: ${err.message}`;
      errEl.classList.remove('hidden');
    } finally {
      lookupBtn.disabled = false;
      lookupBtnText.textContent = 'Lacak Pesanan';
    }
  }
}

const STATUS_STAGE_MAP = {
  'SURVEY_REQUESTED': { step: 1, label: 'Survei Diminta' },
  'SURVEY_SCHEDULED': { step: 1, label: 'Survei Terjadwal' },
  'SURVEY_COMPLETED': { step: 2, label: 'Survei & Penawaran Selesai' },
  'CONTRACT_SIGNED': { step: 3, label: 'Kontrak Disetujui' },
  'AWAITING_PAYMENT_PRE': { step: 3, label: 'Menunggu Pembayaran Kontrak' },
  'TREATMENT_SCHEDULED': { step: 4, label: 'Treatment Dijadwalkan' },
  'TREATMENT_COMPLETED_UNPAID': { step: 4, label: 'Treatment Selesai (Menunggu Pelunasan)' },
  'REPORT_PUBLISHED_CLOSED': { step: 5, label: 'Selesai & Laporan Terbit' }
};

function renderLookupResult(rec) {
  activeOrderRecord = rec;
  const stageInfo = STATUS_STAGE_MAP[rec.status_order] || { step: 1, label: rec.status_order };

  document.getElementById('resOrderId').textContent = rec.order_id;
  document.getElementById('resStatusBadge').textContent = stageInfo.label;
  document.getElementById('resPaymentStatus').textContent = rec.status_bayar || 'PENDING';
  document.getElementById('resNama').textContent = rec.nama || '-';
  document.getElementById('resPropertiHama').textContent = `${rec.tipe_properti || '-'} • ${rec.jenis_hama || '-'}`;
  document.getElementById('resPaketBayar').textContent = `${rec.paket || '-'} (${rec.preferensi_bayar || '-'})`;
  document.getElementById('resJadwalSurvei').textContent = rec.tanggal_survei
    ? `${rec.tanggal_survei}${rec.sesi_survei ? ' • ' + rec.sesi_survei : ''}`
    : '-';
  document.getElementById('resCatatan').textContent = rec.catatan_teknisi || 'Sedang dalam proses penjadwalan oleh tim operasional Nirhama.';

  // Render 5-step progress stepper
  const steps = ['Booking', 'Survei', 'Kontrak', 'Treatment', 'Laporan'];
  const stepperHtml = steps.map((label, idx) => {
    const stepNum = idx + 1;
    const completed = stepNum <= stageInfo.step;
    const isCurrent = stepNum === stageInfo.step;
    const circleClass = completed
      ? 'bg-brand-700 text-white ring-4 ring-brand-100'
      : 'bg-slate-200 text-slate-500';
    const textClass = completed ? 'text-brand-900 font-bold' : 'text-slate-400 font-medium';
    return `
      <div class="flex flex-col items-center">
        <div class="w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold ${circleClass} ${isCurrent ? 'scale-105' : ''} transition">
          ${completed ? '✓' : stepNum}
        </div>
        <span class="mt-2 text-[11px] sm:text-xs ${textClass}">${label}</span>
      </div>
    `;
  }).join('');
  document.getElementById('statusStepper').innerHTML = stepperHtml;

  // Bind Document Buttons
  const btnSurvei = document.getElementById('btnLaporanSurvei');
  const btnTreatment = document.getElementById('btnLaporanTreatment');

  btnSurvei.disabled = !rec.link_laporan_survei;
  btnSurvei.onclick = () => handleOpenDocument(rec.link_laporan_survei, 'survei', rec);

  btnTreatment.disabled = !rec.link_laporan_treatment;
  btnTreatment.onclick = () => handleOpenDocument(rec.link_laporan_treatment, 'treatment', rec);

  const resEl = document.getElementById('lookupResult');
  resEl.classList.remove('hidden');
  resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function handleOpenDocument(link, type, rec) {
  if (!link) return;
  // Jika URL eksternal (Google Drive / PDF hosted), buka langsung di tab baru
  if (link.startsWith('http://') || link.startsWith('https://')) {
    window.open(link, '_blank', 'noopener,noreferrer');
    return;
  }
  // Jika mode demo (#sample-treatment / #sample-survey), tampilkan modal Laporan Digital siap cetak/PDF
  document.getElementById('rptOrderId').textContent = rec.order_id;
  document.getElementById('rptClient').textContent = `${rec.nama} (${rec.tipe_properti})`;
  document.getElementById('rptScope').textContent = `${rec.jenis_hama} • ${rec.paket}`;
  document.getElementById('rptPayment').textContent = `${rec.status_bayar} (${rec.preferensi_bayar})`;
  document.getElementById('rptDate').textContent = new Date().toLocaleDateString('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  document.getElementById('rptNotes').textContent = rec.catatan_teknisi || 'Area telah dilakukan treatment sesuai standar operasional Nirhama.';
  document.getElementById('reportModal').classList.remove('hidden');
}

// =========================================================================
// MODAL CONTROLS
// =========================================================================
function bindModals() {
  const confirmModal = document.getElementById('confirmModal');
  const reportModal = document.getElementById('reportModal');

  document.getElementById('closeConfirmModal').addEventListener('click', () => {
    confirmModal.classList.add('hidden');
  });

  document.getElementById('copyOrderBtn').addEventListener('click', async () => {
    if (!lastCreatedOrder) return;
    try {
      await navigator.clipboard.writeText(lastCreatedOrder.order_id);
      const btn = document.getElementById('copyOrderBtn');
      btn.textContent = '✓ Tersalin!';
      setTimeout(() => (btn.textContent = 'Salin Order ID'), 1800);
    } catch (e) {
      // fallback ignore
    }
  });

  document.getElementById('trackNowBtn').addEventListener('click', () => {
    confirmModal.classList.add('hidden');
    if (!lastCreatedOrder) return;
    document.getElementById('lookupOrderId').value = lastCreatedOrder.order_id;
    document.getElementById('lookupLast4').value = lastCreatedOrder.last4;
    document.getElementById('portal-laporan').scrollIntoView({ behavior: 'smooth' });
    document.getElementById('lookupForm').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  });

  document.getElementById('closeReportModal').addEventListener('click', () => {
    reportModal.classList.add('hidden');
  });
}
