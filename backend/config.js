var CONFIG = {
  SPREADSHEET_ID: "1J4azfR-SJfl3fXLQfxN_vI3eOsn1miDPLyntJw0HVeI",
  GDRIVE_FOLDER_ID: "18JlzPq70UtlMv0LijpvoftCiQ_qLkpgu",
  TIMEZONE: "Asia/Ho_Chi_Minh",
  ADMIN_EXPIRY_MINUTES: 60
};

function setupInitialAdminConfig() {
  // BẢO MẬT: Không lưu mật khẩu thật trong mã nguồn GitHub.
  // Để đổi mật khẩu Admin, mở Apps Script -> Project Settings -> Script Properties -> sửa key ADMIN_CREDS
  // định dạng JSON: {"email_admin@domain.com": "MatKhauManhMoi"}
  // Sau đó chạy hàm revokeAllAdminTokens() để đăng xuất toàn bộ thiết bị cũ.
  var scriptProperties = PropertiesService.getScriptProperties();
  if (!scriptProperties.getProperty("ADMIN_CREDS")) {
    throw new Error("Vui lòng cấu hình ADMIN_CREDS trực tiếp trong Script Properties của Apps Script.");
  }
}

function getConfigSheet() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheet = ss.getSheetByName("CONFIG");
  if (!sheet) {
    sheet = ss.insertSheet("CONFIG");
    sheet.appendRow(["Key", "Value"]);
  }
  return sheet;
}

// Hàm xử lý POST requests (Lưu lịch, Cập nhật điểm danh)