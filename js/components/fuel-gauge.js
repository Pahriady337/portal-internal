/**
 * fuel-gauge.js
 * Komponen indikator bar bensin 8 segmen dengan warna dinamis:
 * - Hijau  (50% - 100%): Aman
 * - Kuning (20% - 49%) : Peringatan awal
 * - Merah  (< 20%)     : Kondisi kritis
 */
(function () {
  var gauge = document.querySelector('.fuel-gauge-lcd');
  var segments = document.querySelectorAll('.fuel-seg');
  var readout = document.getElementById('fuel-readout');
  var hiddenInput = document.getElementById('bensin-bar');
  if (!gauge || !segments.length) return;

  var total = segments.length;

  function applyLevel(level) {
    var pct = Math.round((level / total) * 100);
    var state = 'safe';
    var label = 'Aman';
    var hexColor = '#16A34A';
    var readoutColor = 'text-[#16A34A]';

    if (pct < 20) {
      state = 'danger';
      label = 'Kritis';
      hexColor = '#DC2626';
      readoutColor = 'text-[#DC2626]';
    } else if (pct < 50) {
      state = 'warning';
      label = 'Peringatan';
      hexColor = '#F59E0B';
      readoutColor = 'text-[#D97706]';
    }

    gauge.setAttribute('data-fuel-state', state);
    if (hiddenInput) hiddenInput.value = String(level);

    if (readout) {
      readout.textContent = level + ' / ' + total + ' Bar (' + pct + '% • ' + label + ')';
      readout.className = 'font-label text-label-sm tabular-nums ' + readoutColor;
    }

    segments.forEach(function (s, i) {
      var active = i < level;
      s.classList.toggle('active', active);
      s.style.backgroundColor = active ? hexColor : '#E5E7EB';
      s.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  segments.forEach(function (seg, idx) {
    seg.addEventListener('click', function () {
      var isCurrentlyLastActive =
        seg.classList.contains('active') &&
        (idx === segments.length - 1 || !segments[idx + 1].classList.contains('active'));
      var targetLevel = isCurrentlyLastActive ? idx : idx + 1;
      applyLevel(targetLevel);
    });
  });

  // Inisialisasi warna & readout sesuai nilai awal
  var initialLevel = hiddenInput ? parseInt(hiddenInput.value, 10) : 0;
  if (isNaN(initialLevel)) initialLevel = 0;
  applyLevel(initialLevel);
})();
