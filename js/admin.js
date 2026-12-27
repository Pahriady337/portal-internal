/**
 * admin.js
 * Menghubungkan 5 halaman Portal Admin (desain baru Stitch) ke Google Apps Script & Google Drive.
 */
(function () {
  if (!window.PortalAPI) return;

  var page = window.location.pathname.split('/').pop() || '';
  var session = window.PortalAPI.getSession();

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Logout clear session
  document.querySelectorAll('a[href="login.html"]').forEach(function (a) {
    a.addEventListener('click', function () {
      window.PortalAPI.clearSession();
    });
  });

  // 1. Dashboard Monitor
  if (page === 'portal-admin-dashboard-monitoring.html') {
    window.PortalAPI.apiGet('admin_monitoring').then(function (res) {
      var d = res.data || {};
      var s = d.summary || {};

      // Update 4 KPI numbers in the 2x2 grid
      var kpiGrid = document.querySelector('main section[aria-label] .grid.grid-cols-2, main .grid.grid-cols-2');
      if (kpiGrid) {
        var nums = kpiGrid.querySelectorAll('p.tabular-nums');
        if (nums.length >= 4) {
          nums[0].textContent = s.total_karyawan !== undefined ? s.total_karyawan : nums[0].textContent;
          nums[1].textContent = s.mobil_dipinjam !== undefined ? s.mobil_dipinjam : nums[1].textContent;
          nums[2].textContent = s.barang_dipinjam !== undefined ? s.barang_dipinjam : nums[2].textContent;
          nums[3].textContent = s.dinas_pending !== undefined ? s.dinas_pending : nums[3].textContent;
        }
      }

      // Update Tinjau Approval (N) button
      var approvalLink = document.querySelector('a[href="portal-admin-approval-otomasi-dinas.html"]');
      if (approvalLink && s.dinas_pending !== undefined) {
        var span = approvalLink.querySelector('span');
        if (span) span.textContent = 'Tinjau Approval (' + s.dinas_pending + ')';
      }

      // Update Aktivitas Terbaru
      var list = d.aktivitas_terbaru || [];
      var actSection = document.querySelector('section[aria-label="Aktivitas Terbaru"] .flex.flex-col.gap-gutter-md');
      if (actSection && list.length) {
        actSection.innerHTML = list.map(function (item) {
          var st = String(item.status || '').toUpperCase();
          var badgeCls = st.indexOf('DIPINJAM') !== -1
            ? 'bg-warning-bg text-warning-text'
            : (st.indexOf('MENUNGGU') !== -1 || st.indexOf('PENDING') !== -1
              ? 'bg-info-bg text-info-text'
              : 'bg-success-bg text-success-text');
          return (
            '<article class="bg-surface border border-border rounded-card p-gutter-lg shadow-[0_2px_8px_-2px_rgba(17,24,39,0.04)] flex items-start justify-between gap-gutter-sm">' +
              '<div class="min-w-0">' +
                '<h3 class="font-title text-title-sm text-text-primary truncate">' + esc(item.judul || item.kategori) + '</h3>' +
                '<p class="font-body text-body-sm text-text-secondary tabular-nums">' + esc(item.tanggal || '') + '</p>' +
              '</div>' +
              '<span class="shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill ' + badgeCls + ' font-badge text-badge-xs uppercase">' + esc(st) + '</span>' +
            '</article>'
          );
        }).join('');
      }
    }).catch(function () {});
  }

  // 2. Manajemen User (portal-admin-kelola-master-data.html)
  if (page === 'portal-admin-kelola-master-data.html') {
    var panelUser = document.getElementById('panel-user');
    if (panelUser) {
      // Inject modal for Tambah / Edit User
      var modalHtml =
        '<div id="admin-user-modal" hidden class="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-page-margin">' +
          '<div role="dialog" aria-modal="true" class="w-full max-w-sm bg-surface border border-border rounded-card p-section shadow-2xl flex flex-col gap-gutter-md max-h-[90vh] overflow-y-auto">' +
            '<div class="flex items-center justify-between">' +
              '<h2 id="aum-title" class="font-headline text-headline-md text-text-primary">Tambah Akun Karyawan</h2>' +
              '<button type="button" id="aum-close" class="w-8 h-8 rounded-sm text-text-secondary hover:bg-background inline-flex items-center justify-center"><span class="material-symbols-outlined text-[20px]">close</span></button>' +
            '</div>' +
            '<div id="aum-alert" hidden class="px-gutter-md py-gutter-sm rounded-control text-body-sm border bg-error-bg text-error border-error/20"></div>' +
            '<form id="aum-form" class="flex flex-col gap-gutter-sm">' +
              '<input type="hidden" id="aum-id">' +
              '<div><label class="font-label text-label-sm">Nama Lengkap</label><input id="aum-nama" type="text" required class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
              '<div class="grid grid-cols-2 gap-gutter-sm">' +
                '<div><label class="font-label text-label-sm">NIP</label><input id="aum-nip" type="text" required class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
                '<div><label class="font-label text-label-sm">Username</label><input id="aum-username" type="text" required class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
              '</div>' +
              '<div><label class="font-label text-label-sm">Email</label><input id="aum-email" type="email" required class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
              '<div class="grid grid-cols-2 gap-gutter-sm">' +
                '<div><label class="font-label text-label-sm">Divisi</label><input id="aum-divisi" type="text" value="Umum" class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
                '<div><label class="font-label text-label-sm">Role</label><select id="aum-role" class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"><option value="karyawan">Karyawan</option><option value="admin">Admin</option></select></div>' +
              '</div>' +
              '<div><label class="font-label text-label-sm">Password <span id="aum-hint" class="text-text-secondary font-normal">(otomatis di-hash)</span></label><input id="aum-pass" type="password" minlength="6" class="mt-1 w-full px-3 py-2 rounded-control border border-border text-body-md"></div>' +
              '<button id="aum-submit" type="submit" class="mt-2 w-full py-gutter-md rounded-control bg-gradient-to-r from-brand-purple to-brand-indigo text-on-brand font-label text-label-lg uppercase">Simpan Akun</button>' +
            '</form>' +
          '</div>' +
        '</div>';
      document.body.insertAdjacentHTML('beforeend', modalHtml);

      var modal = document.getElementById('admin-user-modal');
      var form = document.getElementById('aum-form');
      var alertBox = document.getElementById('aum-alert');

      function openModal(u) {
        alertBox.hidden = true;
        document.getElementById('aum-id').value = u ? u.id : '';
        document.getElementById('aum-nama').value = u ? (u.nama || '') : '';
        document.getElementById('aum-nip').value = u ? (u.nip || '') : '';
        document.getElementById('aum-username').value = u ? (u.username || '') : '';
        document.getElementById('aum-email').value = u ? (u.email || '') : '';
        document.getElementById('aum-divisi').value = u ? (u.divisi || '') : 'Umum';
        document.getElementById('aum-role').value = u ? (u.role || 'karyawan') : 'karyawan';
        document.getElementById('aum-pass').value = '';
        document.getElementById('aum-pass').required = !u;
        document.getElementById('aum-title').textContent = u ? 'Edit / Reset Password Akun' : 'Tambah Akun Karyawan';
        document.getElementById('aum-hint').textContent = u ? '(kosongkan jika tidak ubah)' : '(wajib, otomatis di-hash)';
        modal.hidden = false;
      }

      document.getElementById('aum-close').addEventListener('click', function () { modal.hidden = true; });
      modal.addEventListener('click', function (e) { if (e.target === modal) modal.hidden = true; });

      var addBtn = panelUser.querySelector('button');
      if (addBtn) addBtn.addEventListener('click', function () { openModal(null); });

      async function loadUsers() {
        try {
          var res = await window.PortalAPI.apiGet('master_list', { entity: 'users' });
          var users = res.data || [];
          var oldCards = panelUser.querySelectorAll('article');
          oldCards.forEach(function (c) { c.remove(); });

          users.forEach(function (u) {
            var active = String(u.status || '').toUpperCase() === 'AKTIF';
            var badgeCls = active ? 'bg-success-bg text-success-text' : 'bg-warning-bg text-warning-text';
            var nextStatus = active ? 'NONAKTIF' : 'AKTIF';
            var card = document.createElement('article');
            card.className = 'bg-surface border border-border rounded-card p-gutter-lg shadow-[0_2px_8px_-2px_rgba(17,24,39,0.04)] flex flex-col gap-gutter-md';
            card.innerHTML =
              '<div class="flex items-start justify-between gap-gutter-sm">' +
                '<div class="min-w-0">' +
                  '<h3 class="font-title text-title-sm text-text-primary truncate">' + esc(u.nama) + '</h3>' +
                  '<p class="font-body text-body-sm text-text-secondary truncate">@' + esc(u.username) + ' • ' + esc(u.divisi || '-') + ' • ' + esc(u.role) + '</p>' +
                  '<p class="font-body text-body-sm text-text-secondary truncate">' + esc(u.email || '-') + '</p>' +
                '</div>' +
                '<span class="shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill ' + badgeCls + ' font-badge text-badge-xs uppercase">' + esc(u.status) + '</span>' +
              '</div>' +
              '<div class="grid grid-cols-2 gap-gutter-sm">' +
                '<button type="button" data-u-edit=\'' + esc(JSON.stringify(u)) + '\' class="py-gutter-xs px-gutter-sm rounded-control bg-background border border-border text-text-primary font-label text-label-sm">Edit / Reset Pass</button>' +
                '<button type="button" data-u-toggle="' + esc(u.id) + '" data-u-next="' + nextStatus + '" class="py-gutter-xs px-gutter-sm rounded-control bg-warning-bg text-warning-text font-label text-label-sm">' + (active ? 'Nonaktifkan' : 'Aktifkan') + '</button>' +
              '</div>';
            panelUser.appendChild(card);
          });
        } catch (_) {}
      }

      panelUser.addEventListener('click', async function (e) {
        var editBtn = e.target.closest('button[data-u-edit]');
        if (editBtn) {
          openModal(JSON.parse(editBtn.getAttribute('data-u-edit')));
          return;
        }
        var togBtn = e.target.closest('button[data-u-toggle]');
        if (togBtn) {
          togBtn.disabled = true;
          try {
            await window.PortalAPI.apiPost('master_upsert', {
              entity: 'users',
              data: { id: togBtn.getAttribute('data-u-toggle'), status: togBtn.getAttribute('data-u-next') }
            });
            loadUsers();
          } catch (err) {
            alert(err.message);
            togBtn.disabled = false;
          }
        }
      });

      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var btn = document.getElementById('aum-submit');
        btn.disabled = true;
        btn.textContent = 'MENYIMPAN...';
        alertBox.hidden = true;
        var data = {
          id: document.getElementById('aum-id').value || undefined,
          nama: document.getElementById('aum-nama').value.trim(),
          nip: document.getElementById('aum-nip').value.trim(),
          username: document.getElementById('aum-username').value.trim(),
          email: document.getElementById('aum-email').value.trim(),
          divisi: document.getElementById('aum-divisi').value.trim(),
          role: document.getElementById('aum-role').value,
          password: document.getElementById('aum-pass').value
        };
        if (!data.password) delete data.password;
        try {
          await window.PortalAPI.apiPost('master_upsert', { entity: 'users', data: data });
          modal.hidden = true;
          loadUsers();
        } catch (err) {
          alertBox.textContent = err.message || 'Gagal menyimpan user.';
          alertBox.hidden = false;
        } finally {
          btn.disabled = false;
          btn.textContent = 'Simpan Akun';
        }
      });

      loadUsers();
    }
  }

  // 3. Laporan, Ekspor & Arsip Drive (portal-admin-konfigurasi-laporan.html)
  if (page === 'portal-admin-konfigurasi-laporan.html') {
    var exportBtn = document.getElementById('btn-export-csv');
    if (exportBtn) {
      exportBtn.addEventListener('click', async function () {
        exportBtn.disabled = true;
        try {
          var res = await window.PortalAPI.apiGet('export_rekap');
          var rows = res.data || [];
          var csv = ['Modul,ID,Tanggal,Pemohon,Detail,Status'];
          rows.forEach(function (r) {
            csv.push([r.modul, r.id, r.tanggal, r.pemohon, r.detail, r.status].map(function (v) {
              return '"' + String(v || '').replace(/"/g, '""') + '"';
            }).join(','));
          });
          var blob = new Blob([csv.join('\n')], { type: 'text/csv;charset=utf-8;' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Rekap_Portal_Internal_' + new Date().toISOString().slice(0, 10) + '.csv';
          a.click();
        } catch (err) {
          alert(err.message || 'Gagal mengunduh rekap.');
        } finally {
          exportBtn.disabled = false;
        }
      });
    }

    // Set default Drive links + update counts from Apps Script
    var linkMobil = document.querySelector('a[href="#drive-foto-mobil"]');
    var linkKerusakan = document.querySelector('a[href="#drive-kerusakan"]');
    var linkBarang = document.querySelector('a[href="#drive-barang"]');
    var linkDoc = document.querySelector('a[href="#drive-template"]');
    var linkPdf = document.querySelector('a[href="#drive-pdf"]');

    if (linkMobil) { linkMobil.href = 'https://drive.google.com/drive/folders/12oIJMrjsQrgnwtt20vzOTYDQHpA2YQGC'; linkMobil.target = '_blank'; linkMobil.rel = 'noopener'; }
    if (linkKerusakan) { linkKerusakan.href = 'https://drive.google.com/drive/folders/1v-wG2F4YbtU9AmsIe06oIOFz4xCr18Wz'; linkKerusakan.target = '_blank'; linkKerusakan.rel = 'noopener'; }
    if (linkBarang) { linkBarang.href = 'https://drive.google.com/drive/folders/1slEpub-45ZkNKpb2FwYAG2yH6ce6qUCb'; linkBarang.target = '_blank'; linkBarang.rel = 'noopener'; }

    window.PortalAPI.apiGet('drive_archives').then(function (res) {
      var d = res.data || {};
      function setDriveCard(el, url, text) {
        if (!el) return;
        if (url) { el.href = url; el.target = '_blank'; el.rel = 'noopener'; }
        var p = el.querySelector('p');
        if (p && text) p.textContent = text;
      }
      setDriveCard(linkDoc, d.doc_folder_url, 'FORMAT_DOC • ' + (d.doc_count || 0) + ' file');
      setDriveCard(linkPdf, d.pdf_folder_url, 'FORMAT_PDF • ' + (d.pdf_count || 0) + ' dokumen PDF');
      setDriveCard(linkMobil, d.photo_folder_url, 'MOBIL_4_SISI • ' + (d.photo_count || 0) + ' foto');
      setDriveCard(linkKerusakan, d.damage_folder_url, 'MOBIL_DETAIL_KERUSAKAN • ' + (d.damage_count || 0) + ' foto');
      setDriveCard(linkBarang, d.barang_folder_url, 'PINJAM_BARANG • ' + (d.barang_count || 0) + ' foto');
    }).catch(function () {});
  }

  // 4. Log Keamanan (portal-admin-log-keamanan.html)
  if (page === 'portal-admin-log-keamanan.html') {
    window.PortalAPI.apiGet('security_logs').then(function (res) {
      var logs = res.data || [];
      var countEl = document.getElementById('log-count');
      if (countEl) countEl.textContent = logs.length + ' log';
      var listEl = document.querySelector('main .flex.flex-col.gap-gutter-md');
      if (listEl && logs.length) {
        listEl.innerHTML = logs.map(function (l) {
          var st = String(l.status || '').toUpperCase();
          var ok = st === 'BERHASIL';
          var cls = ok ? 'bg-success-bg text-success-text' : 'bg-error-bg text-error';
          return (
            '<article class="bg-surface border border-border rounded-card p-gutter-lg shadow-[0_2px_8px_-2px_rgba(17,24,39,0.04)] flex items-start justify-between gap-gutter-sm">' +
              '<div class="min-w-0">' +
                '<h3 class="font-title text-title-sm text-text-primary truncate">' + esc(l.aktivitas) + ' — @' + esc(l.username) + '</h3>' +
                '<p class="font-body text-body-sm text-text-secondary truncate">' + esc(l.detail) + ' • ' + esc(l.waktu) + '</p>' +
              '</div>' +
              '<span class="shrink-0 inline-flex items-center px-gutter-sm py-gutter-xs rounded-pill ' + cls + ' font-badge text-badge-xs uppercase">' + esc(st) + '</span>' +
            '</article>'
          );
        }).join('');
      }
    }).catch(function () {});
  }

  // 5. Akun Admin (portal-admin-akun.html)
  if (page === 'portal-admin-akun.html' && session && session.user) {
    var u = session.user;
    var h2 = document.querySelector('main h2');
    if (h2 && u.nama) h2.textContent = u.nama;
    var dds = document.querySelectorAll('main dd');
    if (dds.length >= 4) {
      if (u.username) dds[0].textContent = '@' + u.username;
      if (u.email) dds[1].textContent = u.email;
      if (u.jabatan) dds[2].textContent = u.jabatan;
      if (u.divisi) dds[3].textContent = u.divisi;
    }
  }
})();
