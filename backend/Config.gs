/**
 * Config.gs
 * Konfigurasi global, skema kolom Google Sheets, dan helper database/Drive.
 */

var APP_CONFIG = {
  // Kosongkan jika script terikat langsung (bound) ke Google Spreadsheet.
  // Isi dengan Spreadsheet ID jika menggunakan standalone Apps Script.
  SPREADSHEET_ID: '',
  // Nama folder utama di Google Drive untuk menyimpan bukti foto / lampiran.
  DRIVE_ROOT_FOLDER: 'Portal_Internal_Uploads',
  APP_NAME: 'Portal Internal'
};

var SHEETS = {
  USERS: 'Users',
  MASTER_BARANG: 'Master_Barang',
  MASTER_MOBIL: 'Master_Mobil',
  PENERIMAAN_ATK: 'Penerimaan_ATK',
  PEMINJAMAN_BARANG: 'Peminjaman_Barang',
  MOBIL_KANTOR: 'Mobil_Kantor',
  PERJALANAN_DINAS: 'Perjalanan_Dinas',
  LAPORAN_DINAS: 'Laporan_Dinas',
  KONFIGURASI: 'Konfigurasi'
};

var SCHEMA = {};
SCHEMA[SHEETS.USERS] = [
  'id', 'username', 'nip', 'nama', 'email', 'jabatan', 'divisi',
  'no_hp', 'password', 'role', 'status', 'created_at'
];
SCHEMA[SHEETS.MASTER_BARANG] = [
  'id', 'kode', 'nama_barang', 'kategori', 'stok', 'satuan', 'status', 'updated_at'
];
SCHEMA[SHEETS.MASTER_MOBIL] = [
  'id', 'plat_nomor', 'nama_mobil', 'tahun', 'km_terakhir', 'status', 'updated_at'
];
SCHEMA[SHEETS.PENERIMAAN_ATK] = [
  'id', 'user_id', 'nama_user', 'barang', 'jumlah', 'satuan',
  'pemberi', 'catatan', 'foto_url', 'tanggal', 'status', 'created_at'
];
SCHEMA[SHEETS.PEMINJAMAN_BARANG] = [
  'id', 'user_id', 'nama_user', 'barang', 'jumlah', 'tgl_pinjam', 'tgl_kembali',
  'keperluan', 'foto_awal_url', 'kondisi_kembali', 'penerima_kembali',
  'catatan_kembali', 'foto_kembali_url', 'tgl_dikembalikan', 'status', 'created_at'
];
SCHEMA[SHEETS.MOBIL_KANTOR] = [
  'id', 'user_id', 'nama_user', 'mobil', 'plat_nomor', 'tgl_pinjam', 'jam_pinjam',
  'tujuan', 'keperluan', 'km_awal', 'foto_awal_url', 'km_akhir', 'bbm_akhir',
  'kondisi_akhir', 'catatan_kembali', 'foto_akhir_url', 'tgl_kembali', 'status', 'created_at'
];
SCHEMA[SHEETS.PERJALANAN_DINAS] = [
  'id', 'user_id', 'nama_user', 'no_surat', 'jenis', 'tujuan', 'tgl_berangkat',
  'tgl_pulang', 'keperluan', 'estimasi_biaya', 'status', 'approved_by',
  'approved_at', 'catatan_admin', 'created_at'
];
SCHEMA[SHEETS.LAPORAN_DINAS] = [
  'id', 'dinas_id', 'user_id', 'nama_user', 'dasar_surat_tugas', 'dasar_undangan',
  'laporan_tanggal', 'laporan_tujuan', 'anggota_tim', 'kegiatan', 'tindak_lanjut',
  'lampiran_url', 'status', 'created_at'
];
SCHEMA[SHEETS.KONFIGURASI] = [
  'key', 'value', 'deskripsi', 'updated_at'
];

/**
 * Mengembalikan response JSON standar untuk Web App.
 */
function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function okResponse(data, message) {
  return jsonResponse({
    ok: true,
    message: message || 'Berhasil',
    data: data !== undefined ? data : null
  });
}

function errorResponse(message, code) {
  return jsonResponse({
    ok: false,
    error: message || 'Terjadi kesalahan',
    code: code || 400
  });
}

/**
 * Mengambil instance Spreadsheet aktif atau berdasarkan SPREADSHEET_ID.
 */
function getSpreadsheet() {
  if (APP_CONFIG.SPREADSHEET_ID) {
    return SpreadsheetApp.openById(APP_CONFIG.SPREADSHEET_ID);
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet tidak ditemukan. Bind script ke Google Sheets atau isi APP_CONFIG.SPREADSHEET_ID.');
  }
  return ss;
}

/**
 * Mengambil sheet; jika belum ada, otomatis membuat sheet beserta header kolomnya.
 */
function getOrCreateSheet(sheetName) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  var headers = SCHEMA[sheetName];

  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if (headers && headers.length) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  } else if (sheet.getLastRow() === 0 && headers && headers.length) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/**
 * Membaca seluruh baris dari sheet menjadi array of objects.
 */
function readRows(sheetName) {
  var sheet = getOrCreateSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];

  var headers = values[0];
  var rows = [];
  for (var i = 1; i < values.length; i++) {
    var rowObj = {};
    var hasValue = false;
    for (var j = 0; j < headers.length; j++) {
      var val = values[i][j];
      if (val !== '' && val !== null && val !== undefined) hasValue = true;
      rowObj[headers[j]] = val;
    }
    if (hasValue) {
      rowObj._rowIndex = i + 1;
      rows.push(rowObj);
    }
  }
  return rows;
}

/**
 * Menambahkan 1 baris baru sesuai urutan SCHEMA[sheetName].
 */
function appendRow(sheetName, dataObj) {
  var sheet = getOrCreateSheet(sheetName);
  var headers = SCHEMA[sheetName];
  var row = headers.map(function (col) {
    return dataObj[col] !== undefined && dataObj[col] !== null ? dataObj[col] : '';
  });
  sheet.appendRow(row);
  return dataObj;
}

/**
 * Memperbarui baris berdasarkan kolom `id` (atau kolom kunci tertentu).
 */
function updateRowByKey(sheetName, keyCol, keyVal, updates) {
  var sheet = getOrCreateSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return null;

  var headers = values[0];
  var keyIndex = headers.indexOf(keyCol);
  if (keyIndex === -1) return null;

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIndex]) === String(keyVal)) {
      var updatedObj = {};
      for (var j = 0; j < headers.length; j++) {
        var col = headers[j];
        var nextVal = updates[col] !== undefined ? updates[col] : values[i][j];
        values[i][j] = nextVal;
        updatedObj[col] = nextVal;
      }
      sheet.getRange(i + 1, 1, 1, headers.length).setValues([values[i]]);
      return updatedObj;
    }
  }
  return null;
}

/**
 * Menghapus baris berdasarkan kolom kunci.
 */
function deleteRowByKey(sheetName, keyCol, keyVal) {
  var sheet = getOrCreateSheet(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length <= 1) return false;

  var keyIndex = values[0].indexOf(keyCol);
  if (keyIndex === -1) return false;

  for (var i = 1; i < values.length; i++) {
    if (String(values[i][keyIndex]) === String(keyVal)) {
      sheet.deleteRow(i + 1);
      return true;
    }
  }
  return false;
}

function generateId(prefix) {
  return (prefix || 'ID') + '-' + new Date().getTime() + '-' + Math.floor(100 + Math.random() * 900);
}

function nowIso() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', "yyyy-MM-dd'T'HH:mm:ss");
}

function todayDate() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd');
}

/**
 * Menyimpan file Base64 (misal: data:image/jpeg;base64,...) ke Google Drive dan mengembalikan URL-nya.
 */
function saveBase64File(base64Data, fileName, subFolderName) {
  if (!base64Data) return '';
  if (String(base64Data).indexOf('http') === 0) return base64Data;

  var parts = String(base64Data).split(',');
  var meta = parts.length > 1 ? parts[0] : '';
  var rawBase64 = parts.length > 1 ? parts[1] : parts[0];

  var mimeType = 'image/jpeg';
  var match = meta.match(/data:([^;]+);base64/);
  if (match && match[1]) mimeType = match[1];

  var decoded = Utilities.base64Decode(rawBase64);
  var blob = Utilities.newBlob(decoded, mimeType, fileName || ('upload_' + new Date().getTime() + '.jpg'));

  var rootFolder = getOrCreateDriveFolder(DriveApp.getRootFolder(), APP_CONFIG.DRIVE_ROOT_FOLDER);
  var targetFolder = subFolderName ? getOrCreateDriveFolder(rootFolder, subFolderName) : rootFolder;
  var file = targetFolder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getUrl();
}

function getOrCreateDriveFolder(parentFolder, name) {
  var iter = parentFolder.getFoldersByName(name);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(name);
}

/**
 * Mengambil atau membuat secret acak di Script Properties (Brankas Rahasia).
 */
function getOrCreateScriptSecret(propKey) {
  var props = PropertiesService.getScriptProperties();
  var val = props.getProperty(propKey);
  if (!val) {
    val = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    props.setProperty(propKey, val);
  }
  return val;
}

function bytesToHex(bytes) {
  return bytes.map(function (b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

/**
 * Hash password dengan random salt + pepper dari Script Properties (SHA-256).
 * Format: sha256$<salt>$<hexDigest>
 */
function hashPassword(plainPassword, existingSalt) {
  var pepper = getOrCreateScriptSecret('AUTH_PEPPER');
  var salt = existingSalt || Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  var raw = salt + ':' + String(plainPassword) + ':' + pepper;
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw, Utilities.Charset.UTF_8);
  return 'sha256$' + salt + '$' + bytesToHex(digest);
}

/**
 * Memverifikasi password terhadap hash di sheet (mendukung migrasi dari plaintext lama).
 */
function verifyPassword(plainPassword, storedValue) {
  var stored = String(storedValue || '');
  if (stored.indexOf('sha256$') === 0) {
    var parts = stored.split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    var expected = hashPassword(plainPassword, parts[1]);
    return { valid: expected === stored, needsRehash: false };
  }
  // Fallback untuk data lama yang belum di-hash: cocokkan lalu tandai untuk auto-hash
  return { valid: stored === String(plainPassword), needsRehash: stored === String(plainPassword) };
}

/**
 * Jalankan fungsi ini SEKALI dari Apps Script Editor untuk membuat seluruh sheet + data awal.
 */
function setupDatabase() {
  // Pastikan secret di Script Properties sudah terbuat
  getOrCreateScriptSecret('AUTH_PEPPER');
  getOrCreateScriptSecret('TOKEN_SECRET');

  var sheetNames = Object.keys(SCHEMA);
  for (var i = 0; i < sheetNames.length; i++) {
    getOrCreateSheet(sheetNames[i]);
  }

  // Seed Users jika masih kosong (password langsung di-hash)
  if (readRows(SHEETS.USERS).length === 0) {
    appendRow(SHEETS.USERS, {
      id: 'USR-001',
      username: 'pahriady',
      nip: '19950101',
      nama: 'PAHRIADY',
      email: 'pahriady@perusahaan.co.id',
      jabatan: 'Staff Operasional',
      divisi: 'Umum & Logistik',
      no_hp: '6281234567890',
      password: hashPassword('123456'),
      role: 'karyawan',
      status: 'AKTIF',
      created_at: nowIso()
    });
    appendRow(SHEETS.USERS, {
      id: 'USR-ADM',
      username: 'admin',
      nip: '19900101',
      nama: 'Admin HRD & Umum',
      email: 'admin@perusahaan.co.id',
      jabatan: 'Kepala Bagian Umum',
      divisi: 'HRD & GA',
      no_hp: '6281111111111',
      password: hashPassword('admin123'),
      role: 'admin',
      status: 'AKTIF',
      created_at: nowIso()
    });
  }

  // Seed Master Barang
  if (readRows(SHEETS.MASTER_BARANG).length === 0) {
    appendRow(SHEETS.MASTER_BARANG, {
      id: 'BRG-001', kode: 'ATK-01', nama_barang: 'Kertas A4 80gr',
      kategori: 'ATK', stok: 25, satuan: 'Rim', status: 'TERSEDIA', updated_at: nowIso()
    });
    appendRow(SHEETS.MASTER_BARANG, {
      id: 'BRG-002', kode: 'ATK-02', nama_barang: 'Pulpen Hitam Standard',
      kategori: 'ATK', stok: 50, satuan: 'Pcs', status: 'TERSEDIA', updated_at: nowIso()
    });
    appendRow(SHEETS.MASTER_BARANG, {
      id: 'BRG-003', kode: 'INV-01', nama_barang: 'Proyektor Epson EB-X500',
      kategori: 'INVENTARIS', stok: 3, satuan: 'Unit', status: 'TERSEDIA', updated_at: nowIso()
    });
  }

  // Seed Master Mobil
  if (readRows(SHEETS.MASTER_MOBIL).length === 0) {
    appendRow(SHEETS.MASTER_MOBIL, {
      id: 'MBL-001', plat_nomor: 'KH 1234 XX', nama_mobil: 'Toyota Avanza',
      tahun: 2023, km_terakhir: 24500, status: 'TERSEDIA', updated_at: nowIso()
    });
    appendRow(SHEETS.MASTER_MOBIL, {
      id: 'MBL-002', plat_nomor: 'KH 5678 YY', nama_mobil: 'Toyota Innova Zenix',
      tahun: 2024, km_terakhir: 12100, status: 'TERSEDIA', updated_at: nowIso()
    });
  }

  // Seed Konfigurasi
  if (readRows(SHEETS.KONFIGURASI).length === 0) {
    appendRow(SHEETS.KONFIGURASI, {
      key: 'wa_hrd_number', value: '6281111111111',
      deskripsi: 'Nomor WhatsApp HRD untuk notifikasi approval perjalanan dinas', updated_at: nowIso()
    });
    appendRow(SHEETS.KONFIGURASI, {
      key: 'auto_approve_atk', value: 'true',
      deskripsi: 'Otomatis setujui pencatatan penerimaan ATK', updated_at: nowIso()
    });
  }

  return 'Setup database selesai untuk ' + sheetNames.length + ' sheet.';
}
