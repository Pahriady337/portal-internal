/**
 * nav.js
 * Menambahkan slide-out navigation drawer untuk tombol menu navigasi
 * agar seluruh 16 halaman Portal Internal & Portal Admin saling terhubung.
 */
(function () {
  var currentFile = window.location.pathname.split('/').pop() || 'dashboard.html';
  var isAdminUser = false;
  try {
    var rawSess = localStorage.getItem('portal_internal_session');
    var parsedSess = rawSess ? JSON.parse(rawSess) : null;
    isAdminUser = !!(parsedSess && parsedSess.user && String(parsedSess.user.role || '').toLowerCase() === 'admin');
  } catch (_) {}

  var navGroups = [
    {
      label: 'Portal Karyawan',
      items: [
        { file: 'dashboard.html', title: 'Dashboard', icon: 'home' },
        { file: 'layanan.html', title: 'Layanan', icon: 'grid_view' },
        { file: 'riwayat.html', title: 'Riwayat', icon: 'history' },
        { file: 'pengaturan.html', title: 'Pengaturan & Akun', icon: 'settings' }
      ]
    },
    {
      label: 'Form & Operasional',
      items: [
        { file: 'bukti-penerimaan-atk.html', title: 'Bukti Penerimaan Barang', icon: 'inventory_2' },
        { file: 'form-peminjaman-barang.html', title: 'Peminjaman Barang', icon: 'devices' },
        { file: 'form-pengembalian-barang.html', title: 'Pengembalian Barang', icon: 'assignment_return' },
        { file: 'form-peminjaman-mobil-kantor.html', title: 'Peminjaman Mobil Kantor', icon: 'directions_car' },
        { file: 'form-pengembalian-mobil-kantor.html', title: 'Pengembalian Mobil Kantor', icon: 'car_rental' },
        { file: 'perjalanan-dinas.html', title: 'Perjalanan Dinas', icon: 'flight_takeoff' },
        { file: 'laporan-dinas.html', title: 'Laporan Dinas', icon: 'description' }
      ]
    }
  ];

  if (isAdminUser) {
    navGroups.push({
      label: 'Mode Admin (Khusus Admin)',
      items: [
        { file: 'portal-admin-dashboard-monitoring.html', title: 'Dashboard Admin', icon: 'admin_panel_settings' },
        { file: 'portal-admin-approval-otomasi-dinas.html', title: 'Approval Dinas', icon: 'fact_check' },
        { file: 'portal-admin-kelola-master-data.html', title: 'Manajemen User & Armada', icon: 'manage_accounts' },
        { file: 'portal-admin-konfigurasi-laporan.html', title: 'Laporan, Log & Drive', icon: 'analytics' }
      ]
    });
  }

  function createDrawer() {
    if (document.getElementById('portal-nav-drawer')) return;

    var backdrop = document.createElement('div');
    backdrop.id = 'portal-nav-backdrop';
    backdrop.hidden = true;
    backdrop.className = 'fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] transition-opacity';

    var drawer = document.createElement('aside');
    drawer.id = 'portal-nav-drawer';
    drawer.setAttribute('aria-label', 'Menu Navigasi Portal');
    drawer.hidden = true;
    drawer.className = 'fixed top-0 left-0 bottom-0 z-50 w-72 max-w-[85vw] bg-white border-r border-gray-200 shadow-2xl flex flex-col overflow-hidden';

    var headerHtml =
      '<div class="px-4 py-4 border-b border-gray-200 flex items-center justify-between bg-gradient-to-r from-[#7C3AED] to-[#4F46E5] text-white">' +
        '<div>' +
          '<div class="font-bold text-sm tracking-wide uppercase">Portal Internal</div>' +
          '<div class="text-[11px] opacity-90">Navigasi Semua Halaman</div>' +
        '</div>' +
        '<button type="button" id="portal-nav-close" aria-label="Tutup menu" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 inline-flex items-center justify-center">' +
          '<span class="material-symbols-outlined text-[20px]">close</span>' +
        '</button>' +
      '</div>';

    var bodyHtml = '<div class="flex-1 overflow-y-auto p-3 space-y-4">';
    navGroups.forEach(function (group) {
      bodyHtml += '<div>';
      bodyHtml += '<p class="px-2 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">' + group.label + '</p>';
      bodyHtml += '<div class="space-y-1">';
      group.items.forEach(function (item) {
        var active = item.file === currentFile;
        var cls = active
          ? 'flex items-center gap-3 px-3 py-2 rounded-xl bg-[#F2EFFF] text-[#4F46E5] font-semibold text-xs'
          : 'flex items-center gap-3 px-3 py-2 rounded-xl text-gray-700 hover:bg-gray-100 text-xs transition-colors';
        bodyHtml +=
          '<a href="' + item.file + '" class="' + cls + '">' +
            '<span class="material-symbols-outlined text-[18px]">' + item.icon + '</span>' +
            '<span class="truncate">' + item.title + '</span>' +
          '</a>';
      });
      bodyHtml += '</div></div>';
    });
    bodyHtml += '</div>';

    var footerHtml =
      '<div class="p-3 border-t border-gray-200 bg-gray-50 flex items-center justify-between gap-2">' +
        '<a href="login.html" class="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-red-50 hover:text-red-700 text-xs font-semibold text-gray-700 transition-colors">' +
          '<span class="material-symbols-outlined text-[16px]">logout</span>' +
          '<span>Log Out</span>' +
        '</a>' +
      '</div>';

    drawer.innerHTML = headerHtml + bodyHtml + footerHtml;

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function openDrawer() {
      backdrop.hidden = false;
      drawer.hidden = false;
    }

    function closeDrawer() {
      backdrop.hidden = true;
      drawer.hidden = true;
    }

    backdrop.addEventListener('click', closeDrawer);
    document.getElementById('portal-nav-close').addEventListener('click', closeDrawer);

    var triggers = document.querySelectorAll('button[aria-label="Buka menu navigasi"]');
    triggers.forEach(function (btn) {
      btn.addEventListener('click', openDrawer);
    });
    var logoutLinks = document.querySelectorAll('a[href="login.html"]');
    logoutLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        try { localStorage.removeItem('portal_internal_session'); } catch (_) {}
      });
    });

    // Jika user adalah Admin yang sedang berada di halaman User, tampilkan pintasan "Mode Admin" di dropdown akun
    if (isAdminUser && currentFile.indexOf('portal-admin-') !== 0) {
      var accMenu = document.getElementById('account-menu');
      var accLogout = accMenu ? accMenu.querySelector('a[href="login.html"]') : null;
      if (accMenu && accLogout && !accMenu.querySelector('a[href="portal-admin-dashboard-monitoring.html"]')) {
        var modeAdminLink = document.createElement('a');
        modeAdminLink.href = 'portal-admin-dashboard-monitoring.html';
        modeAdminLink.setAttribute('role', 'menuitem');
        modeAdminLink.className = 'px-gutter-lg py-gutter-md flex items-center gap-gutter-md text-brand-indigo font-semibold hover:bg-primary-soft/50 transition-colors';
        modeAdminLink.innerHTML =
          '<span class="material-symbols-outlined text-[20px]" aria-hidden="true">admin_panel_settings</span>' +
          '<span class="font-label text-label-lg">Kembali ke Mode Admin</span>';
        var div = document.createElement('div');
        div.className = 'border-t border-border';
        accMenu.insertBefore(modeAdminLink, accLogout);
        accMenu.insertBefore(div, accLogout);
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createDrawer);
  } else {
    createDrawer();
  }

  // Daftarkan Service Worker agar mendukung Install App / PWA di Mobile
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // Muat komponen efek mobile (Pull-to-Refresh, FAB, Bottom Sheet, Swipe, Skeleton)
  var fxScript = document.createElement('script');
  fxScript.src = 'js/components/mobile-fx.js';
  document.body.appendChild(fxScript);
})();
