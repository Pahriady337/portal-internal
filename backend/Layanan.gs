/**
 * Layanan.gs
 * Komponen endpoint layanan karyawan: Dashboard, Riwayat, ATK, Barang, Mobil Kantor, dan Perjalanan Dinas.
 */

function handleDashboard(params) {
  var userId = String(params.user_id || '');
  var filterByUser = function (rows) {
    return userId ? rows.filter(function (r) { return String(r.user_id) === userId; }) : rows;
  };

  var atk = filterByUser(readRows(SHEETS.PENERIMAAN_ATK));
  var barang = filterByUser(readRows(SHEETS.PEMINJAMAN_BARANG));
  var mobil = filterByUser(readRows(SHEETS.MOBIL_KANTOR));
  var dinas = filterByUser(readRows(SHEETS.PERJALANAN_DINAS));

  var barangAktif = barang.filter(function (r) { return r.status === 'SEDANG DIPINJAM'; }).length;
  var mobilAktif = mobil.filter(function (r) { return r.status === 'SEDANG DIPINJAM'; }).length;
  var dinasSelesai = dinas.filter(function (r) { return r.status === 'SELESAI' || r.status === 'DISETUJUI'; }).length;
  var dinasPending = dinas.filter(function (r) { return r.status === 'MENUNGGU APPROVAL'; }).length;

  return okResponse({
    stats: {
      atk_selesai: atk.length,
      barang_dipinjam: barangAktif,
      mobil_dipinjam: mobilAktif,
      dinas_selesai: dinasSelesai,
      dinas_pending: dinasPending
    },
    aktivitas_terkini: buildRiwayatList(userId).slice(0, 5)
  });
}

function handleRiwayat(params) {
  var userId = String(params.user_id || '');
  var kategori = String(params.kategori || '').toUpperCase();
  var list = buildRiwayatList(userId);

  if (kategori && kategori !== 'SEMUA') {
    list = list.filter(function (item) {
      return String(item.kategori).toUpperCase() === kategori;
    });
  }
  return okResponse(list);
}

function buildRiwayatList(userId) {
  var items = [];
  var matchUser = function (r) {
    return !userId || String(r.user_id) === String(userId);
  };

  readRows(SHEETS.MOBIL_KANTOR).filter(matchUser).forEach(function (r) {
    items.push({
      id: r.id, kategori: 'MOBIL',
      judul: 'Peminjaman Mobil - ' + r.mobil + ' (' + r.plat_nomor + ')',
      tanggal: r.tgl_pinjam || r.created_at, status: r.status, created_at: r.created_at
    });
  });

  readRows(SHEETS.PENERIMAAN_ATK).filter(matchUser).forEach(function (r) {
    items.push({
      id: r.id, kategori: 'ATK',
      judul: 'Penerimaan ATK - ' + r.barang + ' (' + r.jumlah + ' ' + r.satuan + ')',
      tanggal: r.tanggal || r.created_at, status: r.status, created_at: r.created_at
    });
  });

  readRows(SHEETS.PEMINJAMAN_BARANG).filter(matchUser).forEach(function (r) {
    items.push({
      id: r.id, kategori: 'BARANG',
      judul: 'Peminjaman Barang - ' + r.barang + ' (' + r.jumlah + ' unit)',
      tanggal: r.tgl_pinjam || r.created_at, status: r.status, created_at: r.created_at
    });
  });

  readRows(SHEETS.PERJALANAN_DINAS).filter(matchUser).forEach(function (r) {
    items.push({
      id: r.id, kategori: 'DINAS',
      judul: 'Perjalanan Dinas - ' + r.tujuan,
      tanggal: r.tgl_berangkat || r.created_at, status: r.status, created_at: r.created_at
    });
  });

  items.sort(function (a, b) {
    return String(b.created_at).localeCompare(String(a.created_at));
  });
  return items;
}

// --- 1. Penerimaan ATK ---
function handleCreateAtk(payload) {
  var id = generateId('ATK');
  var fotoUrl = payload.foto_bukti ? saveBase64File(payload.foto_bukti, id + '.jpg', 'ATK') : '';
  var record = {
    id: id,
    user_id: payload.user_id || '',
    nama_user: payload.nama_user || '',
    barang: payload.barang || '',
    jumlah: Number(payload.jumlah || 1),
    satuan: payload.satuan || 'Pcs',
    pemberi: payload.pemberi || '',
    catatan: payload.catatan || '',
    foto_url: fotoUrl,
    tanggal: payload.tanggal || todayDate(),
    status: 'SELESAI',
    created_at: nowIso()
  };
  appendRow(SHEETS.PENERIMAAN_ATK, record);
  return okResponse(record, 'Bukti penerimaan ATK berhasil disimpan');
}

function handleListAtk(params) {
  var rows = readRows(SHEETS.PENERIMAAN_ATK);
  if (params.user_id) {
    rows = rows.filter(function (r) { return String(r.user_id) === String(params.user_id); });
  }
  return okResponse(rows);
}

// --- 2. Peminjaman & Pengembalian Barang ---
function handleCreatePinjamBarang(payload) {
  var id = generateId('BRG-PJM');
  var fotoUrl = payload.foto_barang_awal ? saveBase64File(payload.foto_barang_awal, id + '_awal.jpg', 'Barang') : '';
  var record = {
    id: id,
    user_id: payload.user_id || '',
    nama_user: payload.nama_user || '',
    barang: payload.barang || '',
    jumlah: Number(payload.jumlah || 1),
    tgl_pinjam: payload.tgl_pinjam || todayDate(),
    tgl_kembali: payload.tgl_kembali || '',
    keperluan: payload.keperluan || '',
    foto_awal_url: fotoUrl,
    kondisi_kembali: '',
    penerima_kembali: '',
    catatan_kembali: '',
    foto_kembali_url: '',
    tgl_dikembalikan: '',
    status: 'SEDANG DIPINJAM',
    created_at: nowIso()
  };
  appendRow(SHEETS.PEMINJAMAN_BARANG, record);
  return okResponse(record, 'Pengajuan peminjaman barang berhasil dicatat');
}

function handleReturnBarang(payload) {
  var id = String(payload.id || '');
  if (!id) return errorResponse('ID peminjaman barang wajib diisi.');

  var fotoUrl = payload.foto_barang_kembali ? saveBase64File(payload.foto_barang_kembali, id + '_kembali.jpg', 'Barang') : '';
  var updated = updateRowByKey(SHEETS.PEMINJAMAN_BARANG, 'id', id, {
    kondisi_kembali: payload.kondisi_barang || 'Baik',
    penerima_kembali: payload.penerima_kembali || '',
    catatan_kembali: payload.catatan_kembali || '',
    foto_kembali_url: fotoUrl,
    tgl_dikembalikan: todayDate(),
    status: 'DIKEMBALIKAN'
  });
  if (!updated) return errorResponse('Data peminjaman barang tidak ditemukan.', 404);
  return okResponse(updated, 'Pengembalian barang berhasil disimpan');
}

function handleListPinjamBarang(params) {
  var rows = readRows(SHEETS.PEMINJAMAN_BARANG);
  if (params.user_id) {
    rows = rows.filter(function (r) { return String(r.user_id) === String(params.user_id); });
  }
  return okResponse(rows);
}

// --- 3. Mobil Kantor ---
function handleCreatePinjamMobil(payload) {
  var id = generateId('MBL-PJM');
  var fotoUrl = payload.foto_awal ? saveBase64File(payload.foto_awal, id + '_awal.jpg', 'Mobil') : '';
  var record = {
    id: id,
    user_id: payload.user_id || '',
    nama_user: payload.nama_user || '',
    mobil: payload.mobil || '',
    plat_nomor: payload.plat_nomor || '',
    tgl_pinjam: payload.tgl_pinjam || todayDate(),
    jam_pinjam: payload.jam_pinjam || '',
    tujuan: payload.tujuan || '',
    keperluan: payload.keperluan || '',
    km_awal: payload.km_awal || '',
    foto_awal_url: fotoUrl,
    km_akhir: '',
    bbm_akhir: '',
    kondisi_akhir: '',
    catatan_kembali: '',
    foto_akhir_url: '',
    tgl_kembali: '',
    status: 'SEDANG DIPINJAM',
    created_at: nowIso()
  };
  appendRow(SHEETS.MOBIL_KANTOR, record);

  if (payload.plat_nomor) {
    updateRowByKey(SHEETS.MASTER_MOBIL, 'plat_nomor', payload.plat_nomor, {
      status: 'DIPINJAM',
      updated_at: nowIso()
    });
  }
  return okResponse(record, 'Peminjaman mobil kantor berhasil dicatat');
}

function handleReturnMobil(payload) {
  var id = String(payload.id || '');
  if (!id) return errorResponse('ID peminjaman mobil wajib diisi.');

  var fotoUrl = payload.foto_akhir ? saveBase64File(payload.foto_akhir, id + '_akhir.jpg', 'Mobil') : '';
  var updated = updateRowByKey(SHEETS.MOBIL_KANTOR, 'id', id, {
    km_akhir: payload.km_akhir || '',
    bbm_akhir: payload.bbm_akhir || '',
    kondisi_akhir: payload.kondisi_akhir || 'Baik',
    catatan_kembali: payload.catatan_kembali || '',
    foto_akhir_url: fotoUrl,
    tgl_kembali: todayDate(),
    status: 'SELESAI'
  });
  if (!updated) return errorResponse('Data peminjaman mobil tidak ditemukan.', 404);

  if (updated.plat_nomor) {
    updateRowByKey(SHEETS.MASTER_MOBIL, 'plat_nomor', updated.plat_nomor, {
      status: 'TERSEDIA',
      km_terakhir: payload.km_akhir || '',
      updated_at: nowIso()
    });
  }
  return okResponse(updated, 'Pengembalian mobil kantor berhasil disimpan');
}

function handleListPinjamMobil(params) {
  var rows = readRows(SHEETS.MOBIL_KANTOR);
  if (params.user_id) {
    rows = rows.filter(function (r) { return String(r.user_id) === String(params.user_id); });
  }
  return okResponse(rows);
}

// --- 4. Perjalanan Dinas & Laporan Dinas ---
function handleCreateDinas(payload) {
  var id = generateId('DNS');
  var record = {
    id: id,
    user_id: payload.user_id || '',
    nama_user: payload.nama_user || '',
    no_surat: payload.no_surat || ('SPD/' + new Date().getFullYear() + '/' + Math.floor(100 + Math.random() * 900)),
    jenis: payload.jenis || 'Dalam Kota',
    tujuan: payload.tujuan || '',
    tgl_berangkat: payload.tgl_berangkat || todayDate(),
    tgl_pulang: payload.tgl_pulang || todayDate(),
    keperluan: payload.keperluan || '',
    estimasi_biaya: Number(payload.estimasi_biaya || 0),
    status: 'MENUNGGU APPROVAL',
    approved_by: '',
    approved_at: '',
    catatan_admin: '',
    created_at: nowIso()
  };
  appendRow(SHEETS.PERJALANAN_DINAS, record);
  return okResponse(record, 'Pengajuan perjalanan dinas berhasil dikirim');
}

function handleSubmitLaporanDinas(payload) {
  var id = generateId('LPR');
  var lampiranUrl = payload.lampiran ? saveBase64File(payload.lampiran, id + '_lampiran.jpg', 'Dinas') : '';
  var record = {
    id: id,
    dinas_id: payload.dinas_id || '',
    user_id: payload.user_id || '',
    nama_user: payload.nama_user || '',
    dasar_surat_tugas: payload.dasar_surat_tugas || '',
    dasar_undangan: payload.dasar_undangan || '',
    laporan_tanggal: payload.laporan_tanggal || todayDate(),
    laporan_tujuan: payload.laporan_tujuan || '',
    anggota_tim: payload.anggota_tim || '',
    kegiatan: payload.kegiatan || '',
    tindak_lanjut: payload.tindak_lanjut || '',
    lampiran_url: lampiranUrl,
    status: 'TERKIRIM',
    created_at: nowIso()
  };
  appendRow(SHEETS.LAPORAN_DINAS, record);

  if (payload.dinas_id) {
    updateRowByKey(SHEETS.PERJALANAN_DINAS, 'id', payload.dinas_id, {
      status: 'SELESAI'
    });
  }
  return okResponse(record, 'Laporan perjalanan dinas berhasil disimpan');
}

function handleListDinas(params) {
  var rows = readRows(SHEETS.PERJALANAN_DINAS);
  if (params.user_id) {
    rows = rows.filter(function (r) { return String(r.user_id) === String(params.user_id); });
  }
  return okResponse(rows);
}
