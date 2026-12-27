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
