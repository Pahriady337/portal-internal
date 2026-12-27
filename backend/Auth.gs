/**
 * Auth.gs
 * Komponen autentikasi dan manajemen profil pengguna.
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
    if (matchUser && String(u.password) === password) {
      if (String(u.status).toUpperCase() !== 'AKTIF') {
        return errorResponse('Akun Anda sedang nonaktif. Hubungi Admin.', 403);
      }
      return okResponse({
        user: sanitizeUser(u),
        token: Utilities.base64Encode(u.id + ':' + new Date().getTime())
      }, 'Login berhasil');
    }
  }

  return errorResponse('Username/NIP atau password salah.', 401);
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
  if (payload.password_baru) updates.password = payload.password_baru;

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
