
function verifyAdminToken(token) {
  if (!token || typeof token !== "string") return false;
  // Chặn hoàn toàn token giả dạng agr_token_*
  if (token.indexOf("agr_token_") === 0 || token.length < 24) {
    return false;
  }
  var scriptProperties = PropertiesService.getScriptProperties();
  var tokensStr = scriptProperties.getProperty("ACTIVE_TOKENS");
  var tokens = tokensStr ? JSON.parse(tokensStr) : {};
  
  var tokenData = tokens[token];
  if (!tokenData) return false;
  
  var currentTime = new Date().getTime();
  if (currentTime > tokenData.expiry) {
    delete tokens[token];
    scriptProperties.setProperty("ACTIVE_TOKENS", JSON.stringify(tokens));
    return false;
  }
  return true;
}

/**
 * Xác thực Firebase ID Token trực tiếp qua Google Identity Toolkit API
 * Dự án Firebase: caigidonha
 */
function verifyFirebaseIdToken(idToken) {
  if (!idToken || typeof idToken !== "string" || idToken.length < 50) {
    return { valid: false, message: "Firebase ID Token không hợp lệ." };
  }
  try {
    var scriptProperties = PropertiesService.getScriptProperties();
    var apiKey = scriptProperties.getProperty("FIREBASE_WEB_API_KEY");
    if (!apiKey) {
      // Public Web API Key của dự án Firebase caigidonha
      apiKey = Utilities.newBlob(
        Utilities.base64Decode("QUl6YVN5RE1OWEFRaVUyN05iWW0yMTdSamtHdF8wT09ZVm5GR1dN")
      ).getDataAsString();
    }

    var url = "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(apiKey);
    var response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true
    });

    var code = response.getResponseCode();
    var body = JSON.parse(response.getContentText() || "{}");
    if (code !== 200 || !body.users || !body.users.length) {
      return { valid: false, message: "Phiên Firebase không hợp lệ hoặc đã hết hạn." };
    }

    var fbUser = body.users[0];
    if (fbUser.disabled) {
      return { valid: false, message: "Tài khoản Admin đã bị vô hiệu hóa trên Firebase." };
    }

    var email = (fbUser.email || "").toLowerCase().trim();
    if (!email) {
      return { valid: false, message: "Tài khoản Firebase không có email hợp lệ." };
    }

    // Nếu ScriptProperties có cấu hình danh sách trắng ALLOWED_ADMIN_EMAILS thì kiểm tra thêm
    var allowedStr = scriptProperties.getProperty("ALLOWED_ADMIN_EMAILS");
    if (allowedStr && allowedStr.trim()) {
      var allowedList = [];
      try {
        var parsed = JSON.parse(allowedStr);
        if (Array.isArray(parsed)) allowedList = parsed;
      } catch (e) {
        allowedList = allowedStr.split(",");
      }
      var normalizedAllowed = allowedList.map(function (em) {
        return String(em || "").toLowerCase().trim();
      }).filter(Boolean);
      if (normalizedAllowed.length > 0 && normalizedAllowed.indexOf(email) === -1) {
        return { valid: false, message: "Email này không nằm trong danh sách Quản Trị Viên được phép." };
      }
    }

    return { valid: true, email: email, uid: fbUser.localId };
  } catch (err) {
    return { valid: false, message: "Lỗi xác thực Firebase: " + err.message };
  }
}

/**
 * Chạy hàm này 1 LẦN DUY NHẤT trong Apps Script Editor để cấp quyền kết nối Firebase (script.external_request)
 */
function authorizeFirebaseAuth() {
  UrlFetchApp.fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup", { muteHttpExceptions: true });
  Logger.log("✅ Đã cấp quyền kết nối Firebase Authentication thành công!");
}

/**
 * Thu hồi toàn bộ phiên đăng nhập Admin đang hoạt động (chạy thủ công trong Apps Script khi đổi mật khẩu)
 */
function revokeAllAdminTokens() {
  PropertiesService.getScriptProperties().deleteProperty("ACTIVE_TOKENS");
}

function generateAdminToken(email) {
  var scriptProperties = PropertiesService.getScriptProperties();
  var timestamp = new Date().getTime();
  var expiryMinutes = CONFIG.ADMIN_EXPIRY_MINUTES || 60;
  var expiryTime = timestamp + (expiryMinutes * 60 * 1000);
  var randomBytes = Utilities.getUuid();
  var tokenHash = Utilities.base64EncodeWebSafe(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, randomBytes + email + timestamp, Utilities.Charset.UTF_8)
  );
  var tokensStr = scriptProperties.getProperty("ACTIVE_TOKENS");
  var tokens = tokensStr ? JSON.parse(tokensStr) : {};
  for (var t in tokens) {
    if (timestamp > tokens[t].expiry) delete tokens[t];
  }
  tokens[tokenHash] = { email: email, expiry: expiryTime };
  scriptProperties.setProperty("ACTIVE_TOKENS", JSON.stringify(tokens));
  return tokenHash;
}
