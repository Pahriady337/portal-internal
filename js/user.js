/**
 * user.js
 * Menghubungkan seluruh halaman User/Karyawan ke Google Apps Script (PortalAPI):
 * - Kompresi & preview foto kamera otomatis untuk semua input[type="file"]
 * - Sinkronisasi profil header & sapaan user
 * - Dashboard live stats & aktivitas terkini
 * - Riwayat live + filter kategori akurat
 * - Pengiriman seluruh form ke Google Sheets + Google Drive
 */
(function () {
  var page = window.location.pathname.split('/').pop() || '';
  if (!window.PortalAPI) return;

  var session = window.PortalAPI.getSession();
  var user = session && session.user ? session.user : null;

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtDate(val) {
    if (!val) return '';
    var d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function showToast(msg, isError) {
    var existing = document.getElementById('portal-toast');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.id = 'portal-toast';
    el.setAttribute('role', 'status');
    el.className = 'fixed top-4 left-1/2 -translate-x-1/2 z-[60] max-w-sm w-[90%] px-4 py-3 rounded-xl shadow-lg text-xs font-semibold border transition-all ' +
      (isError
        ? 'bg-[#FFEDEA] text-[#BA1A1A] border-[#BA1A1A]/30'
        : 'bg-[#C5FFC8] text-[#005320] border-[#1CA64D]/30');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.remove();
    }, 3500);
  }

  function requireUserSession() {
    if (!session || !session.token || !user) {
      showToast('Silakan login terlebih dahulu agar data tersimpan ke akun Anda.', true);
      setTimeout(function () { window.location.href = 'login.html'; }, 1200);
      return false;
    }
    return true;
  }

  // Sync nama/inisial/email di header dropdown jika ada
  function syncHeaderUser() {
    if (!user) return;
    var initial = (user.nama || user.username || 'U').charAt(0).toUpperCase();
    var trigger = document.getElementById('account-menu-trigger');
    if (trigger) {
      var initSpan = trigger.querySelector('span:first-child');
      if (initSpan) initSpan.textContent = initial;
    }
    var menu = document.getElementById('account-menu');
    if (menu) {
      var mInit = menu.querySelector('span.w-9');
      var mName = menu.querySelector('.font-title');
      var mEmail = menu.querySelector('.font-body');
      if (mInit) mInit.textContent = initial;
      if (mName) mName.textContent = user.nama || user.username;
      if (mEmail) mEmail.textContent = user.email || '';
    }
  }

  // Kompresi gambar ke JPEG max 1024px + preview thumbnail langsung di label kamera
  function compressImageToBase64(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('Gagal membaca file foto')); };
      reader.onload = function (ev) {
        var img = new Image();
        img.onerror = function () { reject(new Error('File bukan gambar valid')); };
        img.onload = function () {
          var maxDim = 1024;
          var w = img.width;
          var h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w > h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          var canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.72));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function initPhotoInputs() {
    var fileInputs = document.querySelectorAll('input[type="file"][accept*="image"]');
    fileInputs.forEach(function (input) {
      input.addEventListener('change', async function () {
        var file = input.files && input.files[0];
        if (!file) return;
        var label = input.closest('label') || document.querySelector('label[for="' + input.id + '"]');
        try {
          if (label) {
            label.classList.add('border-brand-indigo', 'bg-primary-soft/40');
          }
          var base64 = await compressImageToBase64(file);
          input.dataset.base64 = base64;

          if (label) {
            // Sembunyikan ikon & teks placeholder agar foto mengisi penuh kotak garis putus-putus
            Array.prototype.forEach.call(label.children, function (child) {
              if (child.tagName !== 'INPUT' && !child.classList.contains('photo-preview-thumb')) {
                child.classList.add('hidden');
              }
            });
            var isGrid = !!label.closest('.grid-cols-2');
            label.classList.add('relative', 'overflow-hidden');
            label.style.padding = '0';
            label.style.minHeight = isGrid ? '120px' : '160px';

            var oldPrev = label.querySelector('.photo-preview-thumb');
            if (oldPrev) oldPrev.remove();
            var prev = document.createElement('div');
            prev.className = 'photo-preview-thumb relative w-full ' + (isGrid ? 'h-32' : 'h-48');
            prev.innerHTML =
              '<img src="' + base64 + '" alt="Preview Foto" class="w-full h-full object-cover block">' +
              '<span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold backdrop-blur-[2px]">✓ Siap • Ganti</span>';
            label.appendChild(prev);
          }
        } catch (err) {
          showToast(err.message || 'Gagal memproses foto.', true);
        }
      });
    });
  }

  function setSubmitting(form, busy, busyText, idleText) {
    var btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    btn.disabled = busy;
    var span = btn.querySelector('span');
    if (span) span.textContent = busy ? busyText : idleText;
    else btn.textContent = busy ? busyText : idleText;
  }

  // 1. Dashboard Karyawan
  function initDashboard() {
    var h2 = document.querySelector('section[aria-label="Sambutan Karyawan"] h2 span:first-child');
    if (h2 && user && user.nama) {
      h2.textContent = 'Selamat Datang, ' + user.nama;
    }
    if (!session || !session.token || !user) return;

    window.PortalAPI.apiGet('dashboard', { user_id: user.id }).then(function (res) {
      var d = res.data || {};
      var s = d.stats || {};
      var cards = document.querySelectorAll('section[aria-label="Ringkasan Layanan"] a');
      if (cards.length >= 4) {
        var c1 = cards[0].querySelector('p.tabular-nums');
        var c2 = cards[1].querySelector('p.tabular-nums');
        var c3 = cards[2].querySelector('p.tabular-nums');
        var c4Num = cards[3].querySelector('p.tabular-nums');
        var c4Sub = cards[3].querySelector('span.font-body');
        if (c1 && s.atk_selesai !== undefined) c1.textContent = s.atk_selesai;
        if (c2 && s.barang_dipinjam !== undefined) c2.textContent = s.barang_dipinjam;
        if (c3 && s.mobil_dipinjam !== undefined) c3.textContent = s.mobil_dipinjam;
        if (c4Num && s.dinas_selesai !== undefined) c4Num.textContent = s.dinas_selesai;
        if (c4Sub && s.dinas_pending !== undefined) {
          c4Sub.textContent = 'Selesai • ' + s.dinas_pending + ' Pending';
        }
      }

      var list = d.aktivitas_terkini || [];
      var actWrap = document.querySelector('section[aria-label="Aktivitas Terkini"] .flex.flex-col.gap-gutter-md:last-child');
      if (actWrap && list.length) {
        actWrap.innerHTML = list.map(function (item) {
          var st = String(item.status || '').toUpperCase();
          var cls = st.indexOf('DIPINJAM') !== -1
            ? 'bg-warning-bg text-warning-text'
            : (st.indexOf('MENUNGGU') !== -1 ? 'bg-info-bg text-info-text' : 'bg-success-bg text-success-text');
          var href = item.kategori === 'MOBIL' && st.indexOf('DIPINJAM') !== -1
            ? 'form-pengembalian-mobil-kantor.html'
            : (item.kategori === 'BARANG' && st.indexOf('DIPINJAM') !== -1
              ? 'form-pengembalian-barang.html'
              : 'riwayat.html');
          return (
            '<a href="' + href + '" class="bg-surface border border-border rounded-card p-gutter-lg shadow-[0_2px_8px_-2px_rgba(17,24,39,0.04)] hover:border-brand-indigo/40 transition-colors flex flex-col gap-gutter-sm">' +
              '<header class="flex items-start justify-between gap-gutter-sm">' +
                '<h3 class="font-title text-title-sm text-text-primary text-pretty">' + esc(item.judul) + '</h3>' +
                '<span class="shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill ' + cls + ' font-badge text-badge-xs uppercase">' + esc(st) + '</span>' +
              '</header>' +
              '<div class="flex items-center gap-gutter-xs text-text-secondary">' +
                '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_today</span>' +
                '<p class="font-body text-body-sm tabular-nums">' + esc(fmtDate(item.tanggal)) + '</p>' +
              '</div>' +
            '</a>'
          );
        }).join('');
      }
    }).catch(function () {});
  }

  // 2. Riwayat Live + Filter
  function initRiwayat() {
    if (!session || !session.token || !user) return;
    var listSection = document.querySelector('section[aria-label="Daftar Riwayat"]');
    var filterBtns = document.querySelectorAll('[data-history-filter]');
    if (!listSection) return;

    function renderItems(items, filterKey) {
      var fk = String(filterKey || 'semua').toUpperCase();
      var filtered = items.filter(function (it) {
        if (fk === 'SEMUA') return true;
        return String(it.kategori || '').toUpperCase() === fk;
      });
      if (!filtered.length) {
        listSection.innerHTML = '<p class="font-body text-body-sm text-text-secondary text-center py-6 bg-surface border border-border rounded-card">Belum ada riwayat pada kategori ini.</p>';
        return;
      }
      listSection.innerHTML = filtered.map(function (it) {
        var st = String(it.status || '').toUpperCase();
        var badgeCls = st.indexOf('DIPINJAM') !== -1
          ? 'bg-warning-bg text-warning-text'
          : (st.indexOf('MENUNGGU') !== -1 ? 'bg-info-bg text-info-text' : 'bg-success-bg text-success-text');
        var kat = String(it.kategori || '').toUpperCase();
        var katLabel = kat === 'ATK' ? 'PENERIMAAN' : kat;
        var href = kat === 'MOBIL' && st.indexOf('DIPINJAM') !== -1
          ? 'form-pengembalian-mobil-kantor.html'
          : (kat === 'BARANG' && st.indexOf('DIPINJAM') !== -1
            ? 'form-pengembalian-barang.html'
            : '#');
        return (
          '<a href="' + href + '" class="bg-surface border border-border rounded-card p-gutter-lg shadow-[0_2px_8px_-2px_rgba(17,24,39,0.04)] hover:border-brand-indigo/40 transition-colors flex flex-col gap-gutter-sm">' +
            '<div class="flex items-center justify-between gap-gutter-sm">' +
              '<span class="inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill bg-primary-soft text-brand-indigo font-badge text-badge-xs uppercase">' + esc(katLabel) + '</span>' +
              '<span class="shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill ' + badgeCls + ' font-badge text-badge-xs uppercase">' + esc(st) + '</span>' +
            '</div>' +
            '<h3 class="font-title text-title-sm text-text-primary text-pretty">' + esc(it.judul) + '</h3>' +
            '<p class="font-body text-body-sm text-text-secondary tabular-nums">' + esc(fmtDate(it.tanggal)) + '</p>' +
          '</a>'
        );
      }).join('');
    }

    window.PortalAPI.apiGet('riwayat', { user_id: user.id }).then(function (res) {
      var allItems = res.data || [];
      renderItems(allItems, 'semua');
      filterBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var fk = btn.getAttribute('data-history-filter');
          filterBtns.forEach(function (b) {
            var active = b === btn;
            b.setAttribute('aria-selected', active ? 'true' : 'false');
            b.classList.toggle('bg-background', active);
            b.classList.toggle('text-brand-indigo', active);
            b.classList.toggle('text-text-secondary', !active);
          });
          renderItems(allItems, fk);
        });
      });
    }).catch(function () {});
  }

  // 3. Bukti Penerimaan Barang
  function initPenerimaanBarang() {
    var form = document.querySelector('form');
    if (!form) return;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!requireUserSession()) return;
      setSubmitting(form, true, 'MENYIMPAN...', 'Simpan Bukti Penerimaan');
      try {
        await window.PortalAPI.apiPost('atk_create', {
          user_id: user.id,
          nama_user: user.nama || user.username,
          barang: (document.getElementById('nama-barang').value || '').trim(),
          jumlah: Number(document.getElementById('qty-terima').value || 1),
          satuan: document.getElementById('satuan').value,
          penerima: (document.getElementById('penerima').value || '').trim(),
          catatan: (document.getElementById('catatan-kondisi').value || '').trim()
        });
        showToast('Bukti penerimaan barang berhasil disimpan!');
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan penerimaan barang.', true);
        setSubmitting(form, false, 'MENYIMPAN...', 'Simpan Bukti Penerimaan');
      }
    });
  }

  // 4. Form Peminjaman Barang
  function initPinjamBarang() {
    var form = document.querySelector('form');
    if (!form) return;
    var namaEl = document.getElementById('nama-peminjam');
    var divisiEl = document.getElementById('divisi-peminjam');
    if (namaEl && user && user.nama && !namaEl.value) namaEl.value = user.nama;
    if (divisiEl && user && user.divisi && !divisiEl.value) divisiEl.value = user.divisi;

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!requireUserSession()) return;
      var fotoInput = document.getElementById('foto-barang-awal');
      var namaPeminjam = (namaEl && namaEl.value.trim()) || user.nama || user.username;
      var divisiPeminjam = (divisiEl && divisiEl.value.trim()) || '';
      setSubmitting(form, true, 'MENGIRIM...', 'Ajukan Peminjaman Barang');
      try {
        await window.PortalAPI.apiPost('barang_create', {
          user_id: user.id,
          nama_user: divisiPeminjam ? (namaPeminjam + ' (' + divisiPeminjam + ')') : namaPeminjam,
          barang: (document.getElementById('pilih-barang').value || '').trim(),
          jumlah: Number(document.getElementById('jumlah-unit').value || 1),
          tgl_pinjam: document.getElementById('tgl-pinjam').value,
          tgl_kembali: document.getElementById('tgl-kembali').value,
          keperluan: (document.getElementById('keperluan-pinjam').value || '').trim(),
          foto_barang_awal: (fotoInput && fotoInput.dataset.base64) || ''
        });
        showToast('Peminjaman barang berhasil dicatat ke Google Sheets!');
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan peminjaman barang.', true);
        setSubmitting(form, false, 'MENGIRIM...', 'Ajukan Peminjaman Barang');
      }
    });
  }

  // 5. Form Pengembalian Barang
  function initKembaliBarang() {
    var form = document.querySelector('form');
    if (!form || !session || !user) return;

    // Sisipkan dropdown pilihan barang yang sedang dipinjam di paling atas form
    var selectWrap = document.createElement('section');
    selectWrap.className = 'bg-surface border border-border rounded-card p-gutter-xl shadow-[0_2px_8px_-2px_rgba(17,24,39,0.05)] flex flex-col gap-gutter-xs';
    selectWrap.innerHTML =
      '<label for="return-barang-id" class="font-label text-label-lg text-text-primary">Barang yang Dikembalikan</label>' +
      '<select id="return-barang-id" required class="w-full px-gutter-lg py-gutter-md rounded-control border border-border bg-surface text-text-primary font-body text-body-md"><option value="">Memuat daftar pinjaman...</option></select>';
    form.insertBefore(selectWrap, form.firstChild);

    var selectEl = document.getElementById('return-barang-id');
    window.PortalAPI.apiGet('barang_list', { user_id: user.id }).then(function (res) {
      var active = (res.data || []).filter(function (r) { return r.status === 'SEDANG DIPINJAM'; });
      if (!active.length) {
        selectEl.innerHTML = '<option value="">Tidak ada barang yang sedang dipinjam</option>';
      } else {
        selectEl.innerHTML = active.map(function (r) {
          return '<option value="' + esc(r.id) + '">' + esc(r.barang) + ' (' + esc(r.jumlah) + ' unit • ' + esc(r.tgl_pinjam) + ')</option>';
        }).join('');
      }
    }).catch(function () {});

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!requireUserSession()) return;
      var id = selectEl.value;
      if (!id) {
        showToast('Tidak ada transaksi peminjaman barang aktif untuk dikembalikan.', true);
        return;
      }
      var fotoInput = document.getElementById('foto-barang-kembali');
      setSubmitting(form, true, 'MENYIMPAN...', 'Konfirmasi Pengembalian Barang');
      try {
        await window.PortalAPI.apiPost('barang_return', {
          id: id,
          kondisi_barang: document.getElementById('kondisi-barang').value,
          penerima_kembali: (document.getElementById('penerima-kembali').value || '').trim(),
          catatan_kembali: (document.getElementById('catatan-kembali').value || '').trim(),
          foto_barang_kembali: (fotoInput && fotoInput.dataset.base64) || ''
        });
        showToast('Pengembalian barang berhasil disimpan!');
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan pengembalian barang.', true);
        setSubmitting(form, false, 'MENYIMPAN...', 'Konfirmasi Pengembalian Barang');
      }
    });
  }

  // 6. Form Peminjaman Mobil Kantor
  function initPinjamMobil() {
    var form = document.querySelector('form');
    if (!form) return;
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!requireUserSession()) return;
      var unitEl = document.getElementById('unit-mobil');
      var unitText = unitEl.options[unitEl.selectedIndex] ? unitEl.options[unitEl.selectedIndex].text : unitEl.value;
      var parts = unitText.split('—');
      var mobilName = parts[0] ? parts[0].trim() : unitText;
      var platNomor = parts[1] ? parts[1].trim() : '';

      setSubmitting(form, true, 'MENYIMPAN...', 'Ajukan Peminjaman Mobil');
      try {
        await window.PortalAPI.apiPost('mobil_create', {
          user_id: user.id,
          nama_user: user.nama || user.username,
          mobil: mobilName,
          plat_nomor: platNomor,
          tujuan: (document.getElementById('tujuan').value || '').trim(),
          km_awal: document.getElementById('km-awal').value,
          bbm_awal: document.getElementById('bensin-bar') ? document.getElementById('bensin-bar').value : '',
          foto_depan: (document.getElementById('foto-depan') && document.getElementById('foto-depan').dataset.base64) || '',
          foto_belakang: (document.getElementById('foto-belakang') && document.getElementById('foto-belakang').dataset.base64) || '',
          foto_kanan: (document.getElementById('foto-kanan') && document.getElementById('foto-kanan').dataset.base64) || '',
          foto_kiri: (document.getElementById('foto-kiri') && document.getElementById('foto-kiri').dataset.base64) || ''
        });
        showToast('Peminjaman mobil & foto 4 sisi berhasil disimpan!');
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan peminjaman mobil.', true);
        setSubmitting(form, false, 'MENYIMPAN...', 'Ajukan Peminjaman Mobil');
      }
    });
  }

  // 7. Form Pengembalian Mobil Kantor
  function initKembaliMobil() {
    var form = document.querySelector('form');
    if (!form || !session || !user) return;

    var selectWrap = document.createElement('section');
    selectWrap.className = 'bg-surface border border-border rounded-card p-gutter-xl shadow-[0_2px_8px_-2px_rgba(17,24,39,0.05)] flex flex-col gap-gutter-xs';
    selectWrap.innerHTML =
      '<label for="return-mobil-id" class="font-label text-label-lg text-text-primary">Mobil yang Dikembalikan</label>' +
      '<select id="return-mobil-id" required class="w-full px-gutter-lg py-gutter-md rounded-control border border-border bg-surface text-text-primary font-body text-body-md"><option value="">Memuat daftar mobil...</option></select>';
    form.insertBefore(selectWrap, form.firstChild);

    var selectEl = document.getElementById('return-mobil-id');
    window.PortalAPI.apiGet('mobil_list', { user_id: user.id }).then(function (res) {
      var active = (res.data || []).filter(function (r) { return r.status === 'SEDANG DIPINJAM'; });
      if (!active.length) {
        selectEl.innerHTML = '<option value="">Tidak ada mobil yang sedang dipinjam</option>';
      } else {
        selectEl.innerHTML = active.map(function (r) {
          return '<option value="' + esc(r.id) + '">' + esc(r.mobil) + ' (' + esc(r.plat_nomor) + ' • KM Awal ' + esc(r.km_awal) + ')</option>';
        }).join('');
      }
    }).catch(function () {});

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (!requireUserSession()) return;
      var id = selectEl.value;
      if (!id) {
        showToast('Tidak ada peminjaman mobil aktif untuk dikembalikan.', true);
        return;
      }
      var dmg1 = document.getElementById('foto-kerusakan-1');
      setSubmitting(form, true, 'MENYIMPAN...', 'Simpan Pengembalian Mobil');
      try {
        await window.PortalAPI.apiPost('mobil_return', {
          id: id,
          km_akhir: document.getElementById('km-akhir').value,
          bbm_akhir: document.getElementById('bensin-bar') ? document.getElementById('bensin-bar').value : '',
          kondisi_akhir: document.getElementById('kondisi-unit').value,
          catatan_kembali: (document.getElementById('catatan-pengembalian').value || '').trim(),
          foto_depan: (document.getElementById('foto-depan') && document.getElementById('foto-depan').dataset.base64) || '',
          foto_belakang: (document.getElementById('foto-belakang') && document.getElementById('foto-belakang').dataset.base64) || '',
          foto_kanan: (document.getElementById('foto-kanan') && document.getElementById('foto-kanan').dataset.base64) || '',
          foto_kiri: (document.getElementById('foto-kiri') && document.getElementById('foto-kiri').dataset.base64) || '',
          foto_kerusakan: (dmg1 && dmg1.dataset.base64) || ''
        });
        showToast('Pengembalian mobil berhasil disimpan!');
        setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
      } catch (err) {
        showToast(err.message || 'Gagal menyimpan pengembalian mobil.', true);
        setSubmitting(form, false, 'MENYIMPAN...', 'Simpan Pengembalian Mobil');
      }
    });
  }

  // 8. Perjalanan Dinas & Laporan Dinas
  function initDinas() {
    var forms = document.querySelectorAll('form');
    forms.forEach(function (form) {
      if (form.querySelector('#no-surat-tugas')) {
        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (!requireUserSession()) return;
          setSubmitting(form, true, 'MENGIRIM...', 'Ajukan Perjalanan Dinas');
          try {
            var res = await window.PortalAPI.apiPost('dinas_create', {
              user_id: user.id,
              nama_user: user.nama || user.username,
              no_surat: (document.getElementById('no-surat-tugas').value || '').trim(),
              tujuan: (document.getElementById('nama-instansi').value || '').trim(),
              tgl_berangkat: document.getElementById('tgl-berangkat').value,
              tgl_pulang: document.getElementById('tgl-kembali').value,
              keperluan: (document.getElementById('keperluan-dinas').value || '').trim(),
              estimasi_biaya: Number(document.getElementById('uang-makan').value || 0)
            });
            var saved = res.data || {};
            var waNum = String(saved.hrd_wa_number || '6281111111111').replace(/[^0-9]/g, '');
            var approveUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '') +
              'portal-admin-approval-otomasi-dinas.html?id=' + encodeURIComponent(saved.id || '');
            var waText =
              '*PENGAJUAN PERJALANAN DINAS*\n' +
              'ID: ' + (saved.id || '-') + '\n' +
              'No. Surat: ' + (saved.no_surat || '-') + '\n' +
              'Pemohon: ' + (user.nama || user.username) + '\n' +
              'Tujuan: ' + (saved.tujuan || '-') + '\n' +
              'Tanggal: ' + (saved.tgl_berangkat || '-') + ' s/d ' + (saved.tgl_pulang || '-') + '\n' +
              'Keperluan: ' + (saved.keperluan || '-') + '\n\n' +
              'Link Approve Admin:\n' + approveUrl;
            var waUrl = 'https://wa.me/' + waNum + '?text=' + encodeURIComponent(waText);
            showToast('Tersimpan! Membuka WhatsApp HRD...');
            window.open(waUrl, '_blank', 'noopener');
            setTimeout(function () { window.location.href = 'dashboard.html'; }, 1200);
          } catch (err) {
            showToast(err.message || 'Gagal mengirim pengajuan dinas.', true);
            setSubmitting(form, false, 'MENGIRIM...', 'Ajukan Perjalanan Dinas');
          }
        });
      } else if (form.querySelector('#kegiatan-dinas')) {
        form.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (!requireUserSession()) return;
          setSubmitting(form, true, 'MENYIMPAN...', 'Simpan Laporan Dinas');
          try {
            await window.PortalAPI.apiPost('laporan_dinas_create', {
              user_id: user.id,
              nama_user: user.nama || user.username,
              dasar_surat_tugas: document.getElementById('dasar-surat-tugas').value,
              dasar_undangan: (document.getElementById('dasar-undangan').value || '').trim(),
              laporan_tanggal: document.getElementById('laporan-tanggal').value,
              laporan_tujuan: (document.getElementById('laporan-tujuan').value || '').trim(),
              anggota_tim: (document.getElementById('anggota-tim').value || '').trim(),
              kegiatan: (document.getElementById('kegiatan-dinas').value || '').trim(),
              tindak_lanjut: (document.getElementById('tindak-lanjut').value || '').trim()
            });
            showToast('Laporan perjalanan dinas berhasil disimpan!');
            setTimeout(function () { window.location.href = 'dashboard.html'; }, 900);
          } catch (err) {
            showToast(err.message || 'Gagal menyimpan laporan dinas.', true);
            setSubmitting(form, false, 'MENYIMPAN...', 'Simpan Laporan Dinas');
          }
        });
      }
    });
  }

  syncHeaderUser();
  initPhotoInputs();

  switch (page) {
    case 'dashboard.html': initDashboard(); break;
    case 'riwayat.html': initRiwayat(); break;
    case 'bukti-penerimaan-atk.html': initPenerimaanBarang(); break;
    case 'form-peminjaman-barang.html': initPinjamBarang(); break;
    case 'form-pengembalian-barang.html': initKembaliBarang(); break;
    case 'form-peminjaman-mobil-kantor.html': initPinjamMobil(); break;
    case 'form-pengembalian-mobil-kantor.html': initKembaliMobil(); break;
    case 'perjalanan-dinas.html':
    case 'laporan-dinas.html': initDinas(); break;
  }
})();
