/**
 * Admin.gs
 * Komponen Portal Admin: Dashboard Monitoring, Approval Dinas, Master Data, dan Konfigurasi.
 */

function handleAdminMonitoring() {
  var users = readRows(SHEETS.USERS);
  var mobil = readRows(SHEETS.MASTER_MOBIL);
  var pinjamMobil = readRows(SHEETS.MOBIL_KANTOR);
  var pinjamBarang = readRows(SHEETS.PEMINJAMAN_BARANG);
  var dinas = readRows(SHEETS.PERJALANAN_DINAS);
  var atk = readRows(SHEETS.PENERIMAAN_ATK);

  return okResponse({
    summary: {
      total_karyawan: users.filter(function (u) { return u.role === 'karyawan'; }).length,
      total_mobil: mobil.length,
      mobil_dipinjam: pinjamMobil.filter(function (m) { return m.status === 'SEDANG DIPINJAM'; }).length,
      barang_dipinjam: pinjamBarang.filter(function (b) { return b.status === 'SEDANG DIPINJAM'; }).length,
      dinas_pending: dinas.filter(function (d) { return d.status === 'MENUNGGU APPROVAL'; }).length,
      total_atk: atk.length
    },
    dinas_pending_list: dinas.filter(function (d) { return d.status === 'MENUNGGU APPROVAL'; }),
    mobil_aktif_list: pinjamMobil.filter(function (m) { return m.status === 'SEDANG DIPINJAM'; }),
    aktivitas_terbaru: buildRiwayatList('').slice(0, 10)
  });
}

function handleApprovalDinas(payload) {
  var id = String(payload.id || '');
  var decision = String(payload.decision || '').toUpperCase(); // DISETUJUI | DITOLAK
  if (!id || (decision !== 'DISETUJUI' && decision !== 'DITOLAK')) {
    return errorResponse('Parameter id dan decision (DISETUJUI/DITOLAK) wajib valid.');
  }

  var updated = updateRowByKey(SHEETS.PERJALANAN_DINAS, 'id', id, {
    status: decision,
    approved_by: payload.approved_by || 'Admin HRD',
    approved_at: nowIso(),
    catatan_admin: payload.catatan_admin || ''
  });
  if (!updated) return errorResponse('Pengajuan dinas tidak ditemukan.', 404);

  var waMessage = 'Halo ' + updated.nama_user + ', pengajuan Perjalanan Dinas (' +
    updated.no_surat + ' - ' + updated.tujuan + ') telah ' + decision + '.';

  return okResponse({
    dinas: updated,
    wa_template: waMessage
  }, 'Status perjalanan dinas berhasil diubah menjadi ' + decision);
}

// --- Master Data (Mobil, Barang, Users) ---
function resolveMasterSheet(entity) {
  var key = String(entity || '').toLowerCase();
  if (key === 'mobil') return SHEETS.MASTER_MOBIL;
  if (key === 'barang') return SHEETS.MASTER_BARANG;
  if (key === 'users' || key === 'karyawan') return SHEETS.USERS;
  return null;
}

function handleListMaster(params) {
  var sheetName = resolveMasterSheet(params.entity);
  if (!sheetName) return errorResponse('Entity master tidak valid (mobil/barang/users).');

  var rows = readRows(sheetName);
  if (sheetName === SHEETS.USERS) {
    rows = rows.map(sanitizeUser);
  }
  return okResponse(rows);
}

function handleUpsertMaster(payload) {
  var sheetName = resolveMasterSheet(payload.entity);
  if (!sheetName) return errorResponse('Entity master tidak valid (mobil/barang/users).');

  var item = payload.data || {};
  item.updated_at = nowIso();

  if (item.id) {
    if (sheetName === SHEETS.USERS) {
      if (item.password) {
        item.password = hashPassword(item.password);
      } else {
        delete item.password;
      }
    }
    var updated = updateRowByKey(sheetName, 'id', item.id, item);
    if (updated) return okResponse(sheetName === SHEETS.USERS ? sanitizeUser(updated) : updated, 'Data master berhasil diperbarui');
  }

  var prefix = payload.entity === 'mobil' ? 'MBL' : (payload.entity === 'barang' ? 'BRG' : 'USR');
  item.id = item.id || generateId(prefix);
  if (sheetName === SHEETS.USERS) {
    item.created_at = item.created_at || nowIso();
    item.password = hashPassword(item.password || '123456');
    item.role = item.role || 'karyawan';
    item.status = item.status || 'AKTIF';
  }
  appendRow(sheetName, item);
  return okResponse(sheetName === SHEETS.USERS ? sanitizeUser(item) : item, 'Data master berhasil ditambahkan');
}

function handleDeleteMaster(payload) {
  var sheetName = resolveMasterSheet(payload.entity);
  if (!sheetName) return errorResponse('Entity master tidak valid.');
  if (!payload.id) return errorResponse('Parameter id wajib diisi.');

  var ok = deleteRowByKey(sheetName, 'id', payload.id);
  if (!ok) return errorResponse('Data tidak ditemukan.', 404);
  return okResponse({ deleted: payload.id }, 'Data master berhasil dihapus');
}

// --- Konfigurasi Sistem ---
function handleGetConfig() {
  var rows = readRows(SHEETS.KONFIGURASI);
  var map = {};
  rows.forEach(function (r) { map[r.key] = r.value; });
  return okResponse({ list: rows, map: map });
}

function handleUpdateConfig(payload) {
  var items = payload.items || [];
  if (!Array.isArray(items) && payload.key) {
    items = [{ key: payload.key, value: payload.value, deskripsi: payload.deskripsi || '' }];
  }

  items.forEach(function (cfg) {
    var existing = updateRowByKey(SHEETS.KONFIGURASI, 'key', cfg.key, {
      value: cfg.value,
      deskripsi: cfg.deskripsi,
      updated_at: nowIso()
    });
    if (!existing) {
      appendRow(SHEETS.KONFIGURASI, {
        key: cfg.key,
        value: cfg.value,
        deskripsi: cfg.deskripsi || '',
        updated_at: nowIso()
      });
    }
  });

  return okResponse(readRows(SHEETS.KONFIGURASI), 'Konfigurasi sistem berhasil disimpan');
}
