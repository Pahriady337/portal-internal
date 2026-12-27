/**
 * Code.gs
 * Entry point Web App Google Apps Script (doGet & doPost) untuk Portal Internal.
 */

function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = String(params.action || 'health');

    switch (action) {
      case 'health':
        return okResponse({ app: APP_CONFIG.APP_NAME, time: nowIso() }, 'Apps Script Web App aktif');
      case 'dashboard':
        return handleDashboard(params);
      case 'riwayat':
        return handleRiwayat(params);
      case 'profile':
        return handleGetProfile(params);
      case 'atk_list':
        return handleListAtk(params);
      case 'barang_list':
        return handleListPinjamBarang(params);
      case 'mobil_list':
        return handleListPinjamMobil(params);
      case 'dinas_list':
        return handleListDinas(params);
      case 'admin_monitoring':
        return handleAdminMonitoring();
      case 'master_list':
        return handleListMaster(params);
      case 'config_get':
        return handleGetConfig();
      default:
        return errorResponse('Action GET tidak dikenali: ' + action, 404);
    }
  } catch (err) {
    return errorResponse(err.message || String(err), 500);
  }
}

function doPost(e) {
  try {
    var payload = parsePostBody(e);
    var action = String(payload.action || (e && e.parameter && e.parameter.action) || '');

    if (!action) {
      return errorResponse('Parameter action wajib diisi pada body atau query.', 400);
    }

    switch (action) {
      // Auth & Profil
      case 'login':
        return handleLogin(payload);
      case 'verify_session':
        return handleVerifySession(payload);
      case 'forgot_password_request':
        return handleForgotPasswordRequest(payload);
      case 'forgot_password_reset':
        return handleForgotPasswordReset(payload);
      case 'profile_update':
        return handleUpdateProfile(payload);

      // Layanan Karyawan
      case 'atk_create':
        return handleCreateAtk(payload);
      case 'barang_create':
        return handleCreatePinjamBarang(payload);
      case 'barang_return':
        return handleReturnBarang(payload);
      case 'mobil_create':
        return handleCreatePinjamMobil(payload);
      case 'mobil_return':
        return handleReturnMobil(payload);
      case 'dinas_create':
        return handleCreateDinas(payload);
      case 'laporan_dinas_create':
        return handleSubmitLaporanDinas(payload);

      // Portal Admin
      case 'dinas_approve':
        return handleApprovalDinas(payload);
      case 'master_upsert':
        return handleUpsertMaster(payload);
      case 'master_delete':
        return handleDeleteMaster(payload);
      case 'config_update':
        return handleUpdateConfig(payload);

      default:
        return errorResponse('Action POST tidak dikenali: ' + action, 404);
    }
  } catch (err) {
    return errorResponse(err.message || String(err), 500);
  }
}

function parsePostBody(e) {
  if (!e || !e.postData || !e.postData.contents) {
    return (e && e.parameter) ? e.parameter : {};
  }
  var raw = e.postData.contents;
  try {
    return JSON.parse(raw);
  } catch (_) {
    return (e && e.parameter) ? e.parameter : {};
  }
}
