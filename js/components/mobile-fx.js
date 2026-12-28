/**
 * mobile-fx.js
 * Mengaktifkan efek web mobile modern di seluruh halaman:
 * - Pull to refresh (tarik ke bawah untuk muat ulang)
 * - Floating Action Button (FAB) + Bottom Sheet (aksi cepat)
 * - Swipe to dismiss (geser bawah untuk tutup Bottom Sheet / geser samping untuk tutup toast)
 * - Skeleton loading helper (window.PortalFX.renderSkeleton)
 */
(function () {
  var page = window.location.pathname.split('/').pop() || '';
  if (page === 'login.html' || page === 'index.html' || page === 'preview.html') return;

  // 1. Pull to Refresh
  (function initPullToRefresh() {
    var ptr = document.createElement('div');
    ptr.className = 'ptr-indicator';
    ptr.innerHTML = '<span class="material-symbols-outlined text-[16px]">refresh</span><span id="ptr-text">Tarik untuk segarkan</span>';
    document.body.appendChild(ptr);

    var startY = 0;
    var pulling = false;
    var dist = 0;

    window.addEventListener('touchstart', function (e) {
      if (window.scrollY <= 0 && e.touches && e.touches.length === 1) {
        startY = e.touches[0].clientY;
        pulling = true;
        dist = 0;
      }
    }, { passive: true });

    window.addEventListener('touchmove', function (e) {
      if (!pulling || !e.touches || !e.touches.length) return;
      dist = e.touches[0].clientY - startY;
      if (dist > 10 && window.scrollY <= 0) {
        var clamped = Math.min(dist * 0.55, 76);
        ptr.style.transform = 'translate(-50%, ' + (clamped - 40) + 'px)';
        var txt = document.getElementById('ptr-text');
        if (txt) txt.textContent = dist > 75 ? 'Lepas untuk muat ulang' : 'Tarik untuk segarkan';
      }
    }, { passive: true });

    window.addEventListener('touchend', function () {
      if (!pulling) return;
      pulling = false;
      if (dist > 75 && window.scrollY <= 0) {
        var txt = document.getElementById('ptr-text');
        if (txt) txt.textContent = 'Memuat ulang...';
        ptr.style.transform = 'translate(-50%, 14px)';
        setTimeout(function () { window.location.reload(); }, 250);
      } else {
        ptr.style.transform = 'translate(-50%, -100%)';
      }
    }, { passive: true });
  })();

  // 2. Floating Action Button + Bottom Sheet (dengan Swipe to Dismiss)
  var fabPages = ['dashboard.html', 'layanan.html', 'riwayat.html'];
  if (fabPages.indexOf(page) !== -1) {
    var fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'portal-fab';
    fab.setAttribute('aria-label', 'Buat Pengajuan Cepat');
    fab.innerHTML = '<span class="material-symbols-outlined text-[26px]">add</span>';
    document.body.appendChild(fab);

    var backdrop = document.createElement('div');
    backdrop.className = 'bottom-sheet-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="bottom-sheet" role="dialog" aria-modal="true" aria-label="Pengajuan Cepat">' +
        '<div class="bottom-sheet-handle" aria-hidden="true"></div>' +
        '<div class="flex items-center justify-between mb-3">' +
          '<h3 class="font-headline text-headline-md text-text-primary">Buat Pengajuan Baru</h3>' +
          '<button type="button" id="bs-close" class="w-8 h-8 rounded-full bg-background text-text-secondary inline-flex items-center justify-center">' +
            '<span class="material-symbols-outlined text-[18px]">close</span>' +
          '</button>' +
        '</div>' +
        '<div class="snap-x-row gap-2.5 pb-1">' +
          '<a href="bukti-penerimaan-atk.html" class="w-36 bg-background border border-border rounded-card p-3 flex flex-col gap-2 hover:border-brand-indigo">' +
            '<span class="w-9 h-9 rounded-control bg-primary-soft text-brand-purple inline-flex items-center justify-center"><span class="material-symbols-outlined text-[20px]">inventory_2</span></span>' +
            '<span class="font-title text-title-sm text-text-primary">Penerimaan Barang</span>' +
          '</a>' +
          '<a href="form-peminjaman-barang.html" class="w-36 bg-background border border-border rounded-card p-3 flex flex-col gap-2 hover:border-brand-indigo">' +
            '<span class="w-9 h-9 rounded-control bg-primary-soft text-brand-purple inline-flex items-center justify-center"><span class="material-symbols-outlined text-[20px]">devices</span></span>' +
            '<span class="font-title text-title-sm text-text-primary">Pinjam Barang</span>' +
          '</a>' +
          '<a href="form-peminjaman-mobil-kantor.html" class="w-36 bg-background border border-border rounded-card p-3 flex flex-col gap-2 hover:border-brand-indigo">' +
            '<span class="w-9 h-9 rounded-control bg-primary-soft text-brand-purple inline-flex items-center justify-center"><span class="material-symbols-outlined text-[20px]">directions_car</span></span>' +
            '<span class="font-title text-title-sm text-text-primary">Mobil Kantor</span>' +
          '</a>' +
          '<a href="perjalanan-dinas.html" class="w-36 bg-background border border-border rounded-card p-3 flex flex-col gap-2 hover:border-brand-indigo">' +
            '<span class="w-9 h-9 rounded-control bg-primary-soft text-brand-purple inline-flex items-center justify-center"><span class="material-symbols-outlined text-[20px]">flight_takeoff</span></span>' +
            '<span class="font-title text-title-sm text-text-primary">Perjalanan Dinas</span>' +
          '</a>' +
        '</div>' +
        '<p class="mt-3 text-center font-body text-body-sm text-text-secondary">Geser kartu ke samping atau tarik ke bawah untuk menutup</p>' +
      '</div>';
    document.body.appendChild(backdrop);

    var sheet = backdrop.querySelector('.bottom-sheet');
    function openSheet() {
      backdrop.hidden = false;
      sheet.style.transform = 'translateY(0)';
    }
    function closeSheet() {
      backdrop.hidden = true;
      sheet.style.transform = 'translateY(0)';
    }

    fab.addEventListener('click', openSheet);
    document.getElementById('bs-close').addEventListener('click', closeSheet);
    backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeSheet(); });

    // Swipe down to dismiss Bottom Sheet
    var bsStartY = 0;
    var bsDeltaY = 0;
    sheet.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) {
        bsStartY = e.touches[0].clientY;
        bsDeltaY = 0;
      }
    }, { passive: true });
    sheet.addEventListener('touchmove', function (e) {
      if (!e.touches || !e.touches.length) return;
      bsDeltaY = e.touches[0].clientY - bsStartY;
      if (bsDeltaY > 0) {
        sheet.style.transform = 'translateY(' + bsDeltaY + 'px)';
      }
    }, { passive: true });
    sheet.addEventListener('touchend', function () {
      if (bsDeltaY > 80) closeSheet();
      else sheet.style.transform = 'translateY(0)';
    }, { passive: true });
  }

  // 3. Skeleton Loading Helper
  window.PortalFX = {
    renderSkeleton: function (container, count) {
      if (!container) return;
      var n = count || 3;
      var html = '';
      for (var i = 0; i < n; i++) {
        html +=
          '<div class="bg-surface border border-border rounded-card p-gutter-lg flex flex-col gap-2">' +
            '<div class="skeleton-shimmer h-4 w-2/3"></div>' +
            '<div class="skeleton-shimmer h-3 w-1/2"></div>' +
          '</div>';
      }
      container.innerHTML = html;
    }
  };
})();
