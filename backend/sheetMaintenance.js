/**
 * CÔNG CỤ KIỂM TRA SỨC KHỎE & DỌN RÁC AN TOÀN CHO GOOGLE SHEETS (AGARI HR)
 * - auditSpreadsheetHealth(): CHỈ ĐỌC (không xóa bất kỳ dữ liệu nào) -> in báo cáo chi tiết các tab & dữ liệu thừa.
 * - safeCleanupOldSheets(): TỰ ĐỘNG SAO LƯU các tab đăng ký lịch tháng cũ sang file Backup trong Google Drive
 *   TRƯỚC KHI gỡ khỏi file chính để tăng tốc hệ thống, tuyệt đối KHÔNG động vào các sheet cốt lõi!
 */

var PROTECTED_SHEET_EXACT = [
  "CONFIG",
  "XIN_OFF",
  "BangLuong",
  "Booking",
  "AdminLogs",
  "ChangeRequests",
  "Cấp Đổi Áo Thẻ",
  "KhieuNai",
  "DangKyLich"
];

function _isProtectedSheet(name, currentMonthNum) {
  if (!name) return true;
  if (PROTECTED_SHEET_EXACT.indexOf(name) !== -1) return true;
  if (name.indexOf("Ca_") === 0) return true;
  if (name.indexOf("Form Responses") === 0 || name.indexOf("Câu trả lời biểu mẫu") === 0) return true;
  // Luôn bảo vệ toàn bộ tab đăng ký của tháng hiện tại và tháng kế tiếp
  var curPrefix = "T" + currentMonthNum + "_";
  var nextMonth = currentMonthNum === 12 ? 1 : (currentMonthNum + 1);
  var nextPrefix = "T" + nextMonth + "_";
  if (name.indexOf(curPrefix) === 0 || name.indexOf(nextPrefix) === 0) return true;
  return false;
}

/**
 * 1. KIỂM TRA TỔNG THỂ GOOGLE SHEETS (CHỈ ĐỌC - AN TOÀN 100%)
 */
function auditSpreadsheetHealth() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheets = ss.getSheets();
  var now = new Date();
  var currentMonth = Number(Utilities.formatDate(now, CONFIG.TIMEZONE, "M"));

  var coreTabs = [];
  var oldRegTabs = [];
  var emptyJunkTabs = [];
  var otherTabs = [];

  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    var name = sh.getName();
    var rows = sh.getLastRow();
    var cols = sh.getLastColumn();
    var info = name + " (" + rows + " dòng, " + cols + " cột)";

    if (_isProtectedSheet(name, currentMonth)) {
      coreTabs.push(info);
    } else if (/^T(\d+)_/.test(name)) {
      var mNum = Number(name.match(/^T(\d+)_/)[1]);
      if (mNum !== currentMonth) {
        oldRegTabs.push(info);
      } else {
        coreTabs.push(info);
      }
    } else if (rows <= 1 && (/^(Sheet|Trang tính)\d*$/i.test(name) || rows === 0)) {
      emptyJunkTabs.push(info);
    } else {
      otherTabs.push(info);
    }
  }

  Logger.log("========== BÁO CÁO SỨC KHỎE GOOGLE SHEETS (" + Utilities.formatDate(now, CONFIG.TIMEZONE, "dd/MM/yyyy HH:mm") + ") ==========");
  Logger.log("Tổng số sheet hiện có: " + sheets.length);
  Logger.log("\n[1] CÁC SHEET CỐT LÕI (ĐƯỢC BẢO VỆ TUYỆT ĐỐI - " + coreTabs.length + "):\n - " + coreTabs.join("\n - "));
  Logger.log("\n[2] CÁC SHEET ĐĂNG KÝ LỊCH THÁNG CŨ (CÓ THỂ SAO LƯU & DỌN ĐỂ TĂNG TỐC - " + oldRegTabs.length + "):\n - " + (oldRegTabs.length ? oldRegTabs.join("\n - ") : "(Không có)"));
  Logger.log("\n[3] CÁC SHEET TRỐNG / RÁC (<= 1 dòng - " + emptyJunkTabs.length + "):\n - " + (emptyJunkTabs.length ? emptyJunkTabs.join("\n - ") : "(Không có)"));
  Logger.log("\n[4] CÁC SHEET KHÁC (GIỮ NGUYÊN - " + otherTabs.length + "):\n - " + (otherTabs.length ? otherTabs.join("\n - ") : "(Không có)"));
  Logger.log("=========================================================================");

  return {
    totalSheets: sheets.length,
    coreCount: coreTabs.length,
    oldRegTabs: oldRegTabs,
    emptyJunkTabs: emptyJunkTabs,
    otherTabs: otherTabs
  };
}

/**
 * 2. DỌN DẸP AN TOÀN GOOGLE SHEETS (SAO LƯU TRƯỚC KHI XÓA TAB THÁNG CŨ)
 * - Tự tạo file Backup trong Google Drive chứa toàn bộ tab đăng ký tháng cũ (T1..T11) trước khi gỡ khỏi file chính.
 * - Dọn đơn XIN_OFF đã quá hạn (giữ nguyên đơn hôm nay & tương lai).
 * - Giữ tối đa 500 dòng log mới nhất trong AdminLogs.
 * - Xóa các sheet trống hoàn toàn dạng Sheet1 / Trang tính1.
 * - TUYỆT ĐỐI KHÔNG động vào Ca_*, BangLuong, Booking, XIN_OFF hôm nay, CONFIG, ChangeRequests, Cấp Đổi Áo Thẻ, KhieuNai, hay tab tháng hiện tại.
 */
function safeCleanupOldSheets() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var sheets = ss.getSheets();
  var now = new Date();
  var currentMonth = Number(Utilities.formatDate(now, CONFIG.TIMEZONE, "M"));
  var dateStamp = Utilities.formatDate(now, CONFIG.TIMEZONE, "yyyyMMdd_HHmm");

  var tabsToArchive = [];
  var emptyTabsToDelete = [];

  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    var name = sh.getName();
    if (_isProtectedSheet(name, currentMonth)) continue;

    if (/^T(\d+)_/.test(name)) {
      var mNum = Number(name.match(/^T(\d+)_/)[1]);
      if (mNum !== currentMonth) {
        tabsToArchive.push(sh);
      }
    } else if (sh.getLastRow() <= 1 && /^(Sheet|Trang tính)\d*$/i.test(name)) {
      emptyTabsToDelete.push(sh);
    }
  }

  var backupUrl = "";
  if (tabsToArchive.length > 0) {
    // Bước 1: Tạo file Backup riêng để lưu nguyên vẹn 100% dữ liệu cũ
    var backupSs = SpreadsheetApp.create("BACKUP_LichDangKy_Cu_" + dateStamp);
    backupUrl = backupSs.getUrl();

    try {
      if (typeof CONFIG !== "undefined" && CONFIG.GDRIVE_FOLDER_ID) {
        var bFile = DriveApp.getFileById(backupSs.getId());
        DriveApp.getFolderById(CONFIG.GDRIVE_FOLDER_ID).addFile(bFile);
      }
    } catch (e) {}

    for (var j = 0; j < tabsToArchive.length; j++) {
      var copied = tabsToArchive[j].copyTo(backupSs);
      copied.setName(tabsToArchive[j].getName());
    }
    // Xóa Sheet1 mặc định trong file backup
    var defaultBackupSheet = backupSs.getSheetByName("Sheet1") || backupSs.getSheetByName("Trang tính1");
    if (defaultBackupSheet && backupSs.getSheets().length > 1) {
      backupSs.deleteSheet(defaultBackupSheet);
    }

    // Bước 2: Sau khi sao lưu thành công mới gỡ khỏi file chính
    for (var k = 0; k < tabsToArchive.length; k++) {
      ss.deleteSheet(tabsToArchive[k]);
    }
    Logger.log("✅ Đã sao lưu & gỡ " + tabsToArchive.length + " tab đăng ký tháng cũ. Link Backup: " + backupUrl);
  } else {
    Logger.log("ℹ️ Không có tab đăng ký tháng cũ nào cần dọn.");
  }

  // Bước 3: Xóa các tab trống dạng Sheet1 / Trang tính1
  for (var eIdx = 0; eIdx < emptyTabsToDelete.length; eIdx++) {
    if (ss.getSheets().length > 1) {
      ss.deleteSheet(emptyTabsToDelete[eIdx]);
    }
  }

  // Bước 4: Dọn đơn XIN_OFF quá hạn
  if (typeof cleanupOldRequests === "function") {
    cleanupOldRequests();
  }

  // Bước 5: Cắt gọn AdminLogs nếu quá 500 dòng (giữ 500 dòng mới nhất)
  var logSheet = ss.getSheetByName("AdminLogs");
  if (logSheet && logSheet.getLastRow() > 501) {
    var rowsToDelete = logSheet.getLastRow() - 501;
    logSheet.deleteRows(502, rowsToDelete);
    Logger.log("✅ Đã dọn bớt " + rowsToDelete + " dòng log cũ trong AdminLogs (giữ 500 dòng mới nhất).");
  }

  Logger.log("🎉 Hoàn tất dọn dẹp an toàn Google Sheets!");
  return {
    archivedCount: tabsToArchive.length,
    backupUrl: backupUrl,
    emptyDeleted: emptyTabsToDelete.length
  };
}
