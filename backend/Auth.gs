/**
 * Auth.gs
 * Komponen autentikasi dengan Lapis 1 Keamanan:
 * - Secret pepper & HMAC key disimpan di Script Properties (Brankas Rahasia)
 * - Password di-hash menggunakan SHA-256 + per-user salt + pepper
 * - Session token ditandatangani dengan HMAC-SHA256
 */

function handleLogin(payload) {
  var username = String(payload.username || '').trim().toLowerCase();
  var password = String(payload.password || '');

  if (!username || !password) {
    return errorResponse('Username/NIP dan password wajib diisi.', 400);
  }

  var users = readRows(SHEETS.USERS);
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    var matchUser = String(u.username || '').toLowerCase() === username ||
                    String(u.nip || '').toLowerCase() === username;

    if (matchUser) {
      var check = verifyPassword(password, u.password);
      if (!check.valid) {
        return errorResponse('Username/NIP atau password salah.', 401);
      }
      if (String(u.status).toUpperCase() !== 'AKTIF') {
        return errorResponse('Akun Anda sedang nonaktif. Hubungi Admin.', 403);
      }

      // Auto-upgrade password plaintext lama ke format hash SHA-256
      if (check.needsRehash) {
        updateRowByKey(SHEETS.USERS, 'id', u.id, {
          password: hashPassword(password)
        });
      }

      var safeUser = sanitizeUser(u);
      return okResponse({
        user: safeUser,
        token: createSessionToken(safeUser)
      }, 'Login berhasil');
    }
  }

  return errorResponse('Username/NIP atau password salah.', 401);
}

function createSessionToken(user) {
  var secret = getOrCreateScriptSecret('TOKEN_SECRET');
  var payloadObj = {
    uid: user.id,
    role: user.role,
    iat: new Date().getTime()
  };
  var payloadB64 = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  var sigBytes = Utilities.computeHmacSha256Signature(payloadB64, secret);
  var sigB64 = Utilities.base64EncodeWebSafe(sigBytes);
  return payloadB64 + '.' + sigB64;
}

function handleVerifySession(payload) {
  var token = String((payload && payload.token) || '');
  if (!token || token.indexOf('.') === -1) {
    return errorResponse('Token sesi tidak valid.', 401);
  }
  var parts = token.split('.');
  var secret = getOrCreateScriptSecret('TOKEN_SECRET');
  var expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(parts[0], secret)
  );
  if (parts[1] !== expectedSig) {
    return errorResponse('Tanda tangan token tidak valid.', 401);
  }
  var decoded = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(parts[0])).getDataAsString());
  return okResponse({ valid: true, session: decoded });
}

function handleGetProfile(params) {
  var userId = String(params.user_id || '').trim();
  if (!userId) return errorResponse('Parameter user_id wajib diisi.');

  var users = readRows(SHEETS.USERS);
  for (var i = 0; i < users.length; i++) {
    if (String(users[i].id) === userId) {
      return okResponse(sanitizeUser(users[i]));
    }
  }
  return errorResponse('User tidak ditemukan.', 404);
}

function handleUpdateProfile(payload) {
  var userId = String(payload.user_id || '').trim();
  if (!userId) return errorResponse('Parameter user_id wajib diisi.');

  var updates = {};
  if (payload.nama !== undefined) updates.nama = payload.nama;
  if (payload.email !== undefined) updates.email = payload.email;
  if (payload.no_hp !== undefined) updates.no_hp = payload.no_hp;
  if (payload.divisi !== undefined) updates.divisi = payload.divisi;
  if (payload.jabatan !== undefined) updates.jabatan = payload.jabatan;
  if (payload.password_baru) {
    updates.password = hashPassword(payload.password_baru);
  }

  var updated = updateRowByKey(SHEETS.USERS, 'id', userId, updates);
  if (!updated) return errorResponse('User tidak ditemukan.', 404);

  return okResponse(sanitizeUser(updated), 'Profil berhasil diperbarui');
}

function sanitizeUser(u) {
  return {
    id: u.id,
    username: u.username,
    nip: u.nip,
    nama: u.nama,
    email: u.email,
    jabatan: u.jabatan,
    divisi: u.divisi,
    no_hp: u.no_hp,
    role: u.role,
    status: u.status
  };
}

function findUserByIdentifier(identifier) {
  var key = String(identifier || '').trim().toLowerCase();
  if (!key) return null;
  var users = readRows(SHEETS.USERS);
  for (var i = 0; i < users.length; i++) {
    var u = users[i];
    if (
      String(u.username || '').toLowerCase() === key ||
      String(u.nip || '').toLowerCase() === key ||
      String(u.email || '').toLowerCase() === key
    ) {
      return u;
    }
  }
  return null;
}

function maskEmail(email) {
  var parts = String(email || '').split('@');
  if (parts.length !== 2) return email;
  var name = parts[0];
  var visible = name.length <= 2 ? name.charAt(0) : name.slice(0, 2);
  return visible + '***@' + parts[1];
}

/**
 * Lupa Password Step 1: Kirim kode OTP 6 digit ke email terdaftar via MailApp (berlaku 15 menit).
 */
function handleForgotPasswordRequest(payload) {
  var identifier = String(payload.identifier || '').trim();
  if (!identifier) {
    return errorResponse('Masukkan Username, NIP, atau Email Anda.', 400);
  }

  var user = findUserByIdentifier(identifier);
  if (!user) {
    return errorResponse('Akun tidak ditemukan di sistem.', 404);
  }
  if (String(user.status || '').toUpperCase() !== 'AKTIF') {
    return errorResponse('Akun sedang nonaktif. Hubungi Admin HRD.', 403);
  }
  if (!user.email || String(user.email).indexOf('@') === -1) {
    return errorResponse('Akun ini belum memiliki alamat email. Hubungi Admin HRD.', 400);
  }

  var code = String(Math.floor(100000 + Math.random() * 900000));
  var cache = CacheService.getScriptCache();
  cache.put('reset_' + user.id, code, 900); // 15 menit (900 detik)

  MailApp.sendEmail({
    to: user.email,
    subject: 'Kode Reset Password — Portal Internal',
    body:
      'Halo ' + (user.nama || user.username) + ',\n\n' +
      'Berikut adalah kode reset password Portal Internal Anda:\n\n' +
      '    ' + code + '\n\n' +
      'Kode ini berlaku selama 15 menit. Jangan bagikan kode ini kepada siapa pun.\n' +
      'Jika Anda tidak meminta reset password, abaikan email ini.'
  });

  return okResponse(
    { masked_email: maskEmail(user.email) },
    'Kode reset 6 digit telah dikirim ke ' + maskEmail(user.email)
  );
}

/**
 * Lupa Password Step 2: Verifikasi kode 6 digit dari CacheService dan simpan hash password baru.
 */
function handleForgotPasswordReset(payload) {
  var identifier = String(payload.identifier || '').trim();
  var code = String(payload.code || '').trim();
  var newPassword = String(payload.new_password || '');

  if (!identifier || !code || !newPassword) {
    return errorResponse('Identifier, kode 6 digit, dan password baru wajib diisi.', 400);
  }
  if (newPassword.length < 6) {
    return errorResponse('Password baru minimal 6 karakter.', 400);
  }

  var user = findUserByIdentifier(identifier);
  if (!user) {
    return errorResponse('Akun tidak ditemukan.', 404);
  }

  var cache = CacheService.getScriptCache();
  var cachedCode = cache.get('reset_' + user.id);
  if (!cachedCode) {
    return errorResponse('Kode reset sudah kedaluwarsa atau belum diminta. Silakan kirim ulang kode.', 400);
  }
  if (cachedCode !== code) {
    return errorResponse('Kode reset 6 digit tidak sesuai.', 400);
  }

  cache.remove('reset_' + user.id);
  updateRowByKey(SHEETS.USERS, 'id', user.id, {
    password: hashPassword(newPassword)
  });

  return okResponse({ reset: true }, 'Password berhasil diperbarui. Silakan login dengan password baru.');
}
