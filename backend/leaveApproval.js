/**
 * PHÂN HỆ KIỂM TRA QUY ĐỊNH TỰ ĐỘNG & DUYỆT ĐƠN XIN NGHỈ / XIN LÊN CA (AGARI HR)
 * Cột trong sheet XIN_OFF:
 *   A(1): Dấu thời gian | B(2): MÃ OPS | C(3): HỌ VÀ TÊN | D(4): SĐT | E(5): LOẠI (XIN OFF / XIN LÊN CA)
 *   F(6): LÝ DO | G(7): NGÀY | H(8): GHI CHÚ | I(9): CA ĐÍCH
 *   J(10): Trạng Thái | K(11): Chứng Từ | L(12): Lý Do Duyệt / Từ Chối
 */

function _ensureXinOffExtendedHeaders(reqSheet) {
  if (!reqSheet || reqSheet.getLastRow() === 0) return;
  var lastCol = reqSheet.getLastColumn();
  if (lastCol < 12) {
    var headers = reqSheet.getRange(1, 1, 1, Math.max(lastCol, 12)).getValues()[0];
    if (!headers[9]) reqSheet.getRange(1, 10).setValue("Trạng Thái");
    if (!headers[10]) reqSheet.getRange(1, 11).setValue("Chứng Từ");
    if (!headers[11]) reqSheet.getRange(1, 12).setValue("Lý Do Duyệt / Từ Chối");
  }
}

function _uploadLeaveEvidenceToDrive(base64Data, empId, folderId) {
  if (!base64Data || typeof base64Data !== "string") return "";
  try {
    var fId = folderId || (typeof CONFIG !== "undefined" && CONFIG.GDRIVE_FOLDER_ID) || "18JlzPq70UtlMv0LijpvoftCiQ_qLkpgu";
    var mimeType = "image/jpeg";
    var raw = base64Data;
    if (raw.indexOf(",") !== -1) {
      var parts = raw.split(",");
      var m = parts[0].match(/data:([^;]+);base64/);
      if (m && m[1]) mimeType = m[1];
      raw = parts[1];
    }
    var bytes = Utilities.base64Decode(raw);
    var ext = mimeType.indexOf("png") !== -1 ? "png" : "jpg";
    var stamp = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyyMMdd_HHmmss");
    var fileName = "ChungTu_XinOff_" + (empId || "OPS") + "_" + stamp + "." + ext;
    var blob = Utilities.newBlob(bytes, mimeType, fileName);
    var folder = DriveApp.getFolderById(fId);
    var file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {}
    return file.getUrl();
  } catch (e) {
    Logger.log("[LeaveEvidence] Upload Drive error: " + e.message);
    return "";
  }
}

/**
 * Kiểm tra tự động quy định Xin Off:
 * - Nghỉ có kế hoạch: gửi trước ít nhất 1 ngày làm việc (offDate > todayVN)
 * - Nghỉ đột xuất trong ngày (offDate == todayVN):
 *     1) Phải gửi trước ít nhất 6 tiếng trước giờ chốt chấm công/vào ca (Ca 18h -> 12:00; Ca 22h -> 16:00)
 *     2) Bắt buộc đính kèm ảnh chứng từ (giấy khám bệnh/đơn thuốc/minh chứng)
 * - Lý do phải rõ ràng (>= 6 ký tự, không phải lý do chung chung kiểu "bận", "mệt", "ngủ quên" khi không có chứng từ)
 */
function _evaluateLeavePolicy(reqType, compReqDate, reqTargetShift, reqReason, evidenceUrl, refDateObj) {
  if (reqType !== "XIN OFF") {
    return { valid: true, isEmergency: false, violations: [], summary: "Đạt quy định" };
  }

  var now = refDateObj instanceof Date ? refDateObj : new Date();
  var todayVN = Utilities.formatDate(now, CONFIG.TIMEZONE, "yyyy-MM-dd");
  var hh = parseInt(Utilities.formatDate(now, CONFIG.TIMEZONE, "H"), 10);
  var mm = parseInt(Utilities.formatDate(now, CONFIG.TIMEZONE, "m"), 10);
  var nowMinutes = hh * 60 + mm;

  var violations = [];
  var isEmergency = false;

  if (compReqDate && compReqDate < todayVN) {
    violations.push("Ngày xin nghỉ (" + compReqDate + ") đã qua");
  } else if (!compReqDate || compReqDate === todayVN) {
    isEmergency = true;
    // Mốc hạn chót trước 6 tiếng so với giờ vào ca/kết thúc chấm công
    var shiftStr = String(reqTargetShift || "").trim();
    var deadlineMin = 12 * 60; // Mặc định Ca 18:00-22:00 -> 12:00
    var deadlineLabel = "12:00";
    if (shiftStr.indexOf("22:00") === 0) {
      deadlineMin = 16 * 60; // Ca Đêm 22:00 -> 16:00
      deadlineLabel = "16:00";
    } else if (shiftStr.indexOf("13:00") === 0) {
      deadlineMin = 7 * 60;
      deadlineLabel = "07:00";
    } else if (shiftStr.indexOf("06:00") === 0) {
      deadlineMin = 0; // Ca sáng 6h phải báo từ hôm trước
      deadlineLabel = "23:59 hôm trước";
    }

    if (nowMinutes > deadlineMin) {
      violations.push("Quá hạn xin nghỉ đột xuất (ca " + (shiftStr || "18:00-22:00") + " phải báo trước " + deadlineLabel + " – trước 6 tiếng)");
    }

    if (!evidenceUrl || String(evidenceUrl).trim() === "") {
      violations.push("Thiếu ảnh chứng từ/minh chứng bắt buộc cho đơn nghỉ đột xuất trong ngày");
    }
  }

  var cleanReason = String(reqReason || "").trim().toLowerCase();
  var invalidVagueReasons = [
    "bận", "ban", "mệt", "met", "ngủ quên", "ngu quen", "việc riêng", "viec rieng",
    "bận việc", "ban viec", "bận việc riêng", "ban viec rieng", "không thích", "khong thich",
    "kẹt xe", "ket xe", "lười", "luoi", "nghỉ", "nghi", "off", "xin off", "xin nghỉ", "xin nghi"
  ];
  if (cleanReason.length < 6) {
    violations.push("Lý do xin nghỉ quá ngắn/không rõ ràng");
  } else if (invalidVagueReasons.indexOf(cleanReason) !== -1 && !evidenceUrl) {
    violations.push("Lý do chung chung ('" + reqReason + "') không kèm chứng từ hợp lệ");
  }

  return {
    valid: violations.length === 0,
    isEmergency: isEmergency,
    violations: violations,
    summary: violations.length === 0 ? (isEmergency ? "Đột xuất có chứng từ hợp lệ" : "Nghỉ có kế hoạch hợp lệ") : violations.join("; ")
  };
}

function _applyApprovedRequestToShift(reqSs, reqType, reqEmpId, reqEmpName, reqPhone, reqReason, reqNote, reqTargetShift, reqTimestamp) {
  var searchId = String(reqEmpId || "").toLowerCase().trim();
  var searchName = String(reqEmpName || "").toLowerCase().trim();
  var allSheets = reqSs.getSheets();

  if (reqType === "XIN OFF") {
    for (var s = 0; s < allSheets.length; s++) {
      var sName = allSheets[s].getName();
      if (sName.indexOf("Ca_") !== 0) continue;
      if (reqTargetShift && reqTargetShift !== "ALL") {
        var cleanTarget = reqTargetShift.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        var cleanSheet = sName.replace(/^Ca_/i, "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
        if (cleanSheet !== cleanTarget) continue;
      }
      var dataRange = allSheets[s].getDataRange();
      var values = dataRange.getValues();
      if (values.length <= 1) continue;

      var headers = values[0];
      var statusCol = headers.indexOf("Trạng Thái") !== -1 ? headers.indexOf("Trạng Thái") + 1 : headers.length - 2;
      var timeCol = headers.indexOf("Thời Gian") !== -1 ? headers.indexOf("Thời Gian") + 1 : headers.length - 1;
      var phoneCol = headers.indexOf("SĐT") !== -1 ? headers.indexOf("SĐT") + 1 : headers.length;
      var noteCol = headers.indexOf("Ghi Chú") !== -1 ? headers.indexOf("Ghi Chú") + 1 : headers.length - 3;

      var hasUpdate = false;
      for (var r = 1; r < values.length; r++) {
        var empIdInSheet = (values[r][1] || "").toString().toLowerCase().trim();
        var empNameInSheet = (values[r][2] || "").toString().toLowerCase().trim();
        if (empIdInSheet === searchId || (empNameInSheet && empNameInSheet === searchName)) {
          var currentStatus = (values[r][statusCol - 1] || "").toString().toLowerCase();
          if (currentStatus !== "confirmed") {
            values[r][statusCol - 1] = "off";
            values[r][timeCol - 1] = reqTimestamp || Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "HH:mm:ss dd/MM/yyyy");
            if (reqReason) values[r][noteCol - 1] = reqReason;
            if (reqPhone) values[r][phoneCol - 1] = reqPhone;
            hasUpdate = true;
          }
        }
      }
      if (hasUpdate) dataRange.setValues(values);
    }
  } else if (reqType === "XIN LÊN CA" && reqTargetShift) {
    var cleanT = reqTargetShift.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    var targetSheet = null;
    for (var ts = 0; ts < allSheets.length; ts++) {
      var tsName = allSheets[ts].getName();
      if (tsName.indexOf("Ca_") === 0 && tsName.replace(/^Ca_/i, "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase() === cleanT) {
        targetSheet = allSheets[ts];
        break;
      }
    }
    if (!targetSheet) {
      targetSheet = reqSs.getSheetByName("Ca_" + reqTargetShift.replace(":", "").replace("-", "_"));
    }
    if (targetSheet) {
      var tValues = targetSheet.getDataRange().getValues();
      if (tValues.length > 0) {
        var tHeaders = tValues[0];
        var foundIndex = -1;
        for (var tr = 1; tr < tValues.length; tr++) {
          var trId = (tValues[tr][1] || "").toString().toLowerCase().trim();
          var trName = (tValues[tr][2] || "").toString().toLowerCase().trim();
          if (trId === searchId || (trName && trName === searchName)) {
            foundIndex = tr;
            break;
          }
        }
        var tNoteIndex = tHeaders.indexOf("Ghi Chú") !== -1 ? tHeaders.indexOf("Ghi Chú") : tHeaders.length - 4;
        var tStatusIndex = tHeaders.indexOf("Trạng Thái") !== -1 ? tHeaders.indexOf("Trạng Thái") : tHeaders.length - 3;
        var tTimeIndex = tHeaders.indexOf("Thời Gian") !== -1 ? tHeaders.indexOf("Thời Gian") : tHeaders.length - 2;
        var tPhoneIndex = tHeaders.indexOf("SĐT") !== -1 ? tHeaders.indexOf("SĐT") : tHeaders.length - 1;

        if (foundIndex > -1) {
          var curStatus = (tValues[foundIndex][tStatusIndex] || "").toString().toLowerCase();
          if (curStatus !== "confirmed") {
            targetSheet.getRange(foundIndex + 1, tStatusIndex + 1).setValue("pending");
            targetSheet.getRange(foundIndex + 1, tTimeIndex + 1).setValue(reqTimestamp);
            if (reqNote || reqReason) targetSheet.getRange(foundIndex + 1, tNoteIndex + 1).setValue(reqNote || reqReason);
            if (reqPhone) targetSheet.getRange(foundIndex + 1, tPhoneIndex + 1).setValue(reqPhone);
          }
        } else {
          var newRow = new Array(tHeaders.length);
          for (var k = 0; k < newRow.length; k++) newRow[k] = "";
          newRow[0] = tValues.length;
          newRow[1] = reqEmpId;
          newRow[2] = reqEmpName;
          newRow[3] = "A-OS";
          for (var p = 4; p < tNoteIndex; p++) newRow[p] = "Chưa xếp";
          if (tNoteIndex >= 4) {
            newRow[tNoteIndex] = reqNote || reqReason || "Xin lên ca (Đã duyệt)";
            newRow[tStatusIndex] = "pending";
            newRow[tTimeIndex] = reqTimestamp;
            newRow[tPhoneIndex] = reqPhone;
          }
          targetSheet.appendRow(newRow);
        }
      }
    }
  }
}

function _revertRejectedOffInShift(reqSs, reqEmpId, reqEmpName, reqTargetShift) {
  var searchId = String(reqEmpId || "").toLowerCase().trim();
  var searchName = String(reqEmpName || "").toLowerCase().trim();
  var allSheets = reqSs.getSheets();
  for (var s = 0; s < allSheets.length; s++) {
    var sName = allSheets[s].getName();
    if (sName.indexOf("Ca_") !== 0) continue;
    if (reqTargetShift && reqTargetShift !== "ALL") {
      var cleanTarget = reqTargetShift.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      var cleanSheet = sName.replace(/^Ca_/i, "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
      if (cleanSheet !== cleanTarget) continue;
    }
    var dataRange = allSheets[s].getDataRange();
    var values = dataRange.getValues();
    if (values.length <= 1) continue;
    var headers = values[0];
    var statusCol = headers.indexOf("Trạng Thái") !== -1 ? headers.indexOf("Trạng Thái") + 1 : headers.length - 2;
    var hasUpdate = false;
    for (var r = 1; r < values.length; r++) {
      var empIdInSheet = (values[r][1] || "").toString().toLowerCase().trim();
      var empNameInSheet = (values[r][2] || "").toString().toLowerCase().trim();
      if (empIdInSheet === searchId || (empNameInSheet && empNameInSheet === searchName)) {
        var cur = (values[r][statusCol - 1] || "").toString().toLowerCase().trim();
        if (cur === "off" || cur === "xin off") {
          values[r][statusCol - 1] = "pending";
          hasUpdate = true;
        }
      }
    }
    if (hasUpdate) dataRange.setValues(values);
  }
}

/**
 * Admin bấm Duyệt hoặc Từ Chối một đơn trong sheet XIN_OFF
 */
function handleUpdateRequestStatus(data) {
  try {
    var rowIndex = parseInt(data.rowIndex, 10);
    var decision = String(data.decision || "").toLowerCase().trim(); // 'approved' | 'rejected' | 'auto_rejected'
    var decisionReason = String(data.decisionReason || "").trim();
    var adminEmail = String(data.adminEmail || "Admin").trim();

    if (!rowIndex || rowIndex < 2) {
      return sendErrorResponse("Thiếu rowIndex hợp lệ.");
    }

    var reqSs = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var reqSheet = reqSs.getSheetByName("XIN_OFF");
    if (!reqSheet || rowIndex > reqSheet.getLastRow()) {
      return sendErrorResponse("Không tìm thấy đơn yêu cầu trong sheet XIN_OFF.");
    }

    _ensureXinOffExtendedHeaders(reqSheet);

    var rowVals = reqSheet.getRange(rowIndex, 1, 1, Math.max(reqSheet.getLastColumn(), 12)).getValues()[0];
    var reqEmpId = String(rowVals[1] || "").toUpperCase().trim();
    var reqEmpName = String(rowVals[2] || "").trim();
    var reqPhone = String(rowVals[3] || "").trim();
    var rawType = String(rowVals[4] || "").toUpperCase().replace(/_/g, " ").trim();
    var reqType = (rawType.indexOf("LEN") !== -1 || rawType.indexOf("LÊN") !== -1) ? "XIN LÊN CA" : "XIN OFF";
    var reqReason = String(rowVals[5] || "").trim();
    var reqNote = String(rowVals[7] || "").trim();
    var reqTargetShift = String(rowVals[8] || "").trim();

    var nowStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "HH:mm dd/MM/yyyy");
    var statusText = "CHỜ DUYỆT";
    var noteText = decisionReason;

    if (decision === "approved") {
      statusText = "ĐÃ DUYỆT";
      noteText = (decisionReason ? decisionReason + " • " : "") + "Duyệt bởi " + adminEmail + " (" + nowStr + ")";
      _applyApprovedRequestToShift(reqSs, reqType, reqEmpId, reqEmpName, reqPhone, reqReason, reqNote, reqTargetShift, nowStr);
    } else if (decision === "auto_rejected") {
      statusText = "TỰ ĐỘNG TỪ CHỐI";
      noteText = decisionReason || "Không đúng quy định nội quy AGARI HR";
      if (reqType === "XIN OFF") _revertRejectedOffInShift(reqSs, reqEmpId, reqEmpName, reqTargetShift);
    } else if (decision === "rejected") {
      statusText = "TỪ CHỐI";
      noteText = (decisionReason || "Admin không duyệt") + " • " + adminEmail + " (" + nowStr + ")";
      if (reqType === "XIN OFF") _revertRejectedOffInShift(reqSs, reqEmpId, reqEmpName, reqTargetShift);
    } else {
      return sendErrorResponse("Trạng thái duyệt không hợp lệ.");
    }

    reqSheet.getRange(rowIndex, 10).setValue(statusText);
    reqSheet.getRange(rowIndex, 12).setValue(noteText);

    return sendSuccessResponse({
      rowIndex: rowIndex,
      status: decision,
      statusText: statusText,
      decisionReason: noteText
    }, "Đã cập nhật trạng thái đơn: " + statusText);
  } catch (err) {
    return sendErrorResponse("Lỗi cập nhật trạng thái đơn: " + err.message);
  }
}

/**
 * Quét hàng loạt các đơn đang CHỜ DUYỆT vi phạm quy định và tự động từ chối
 */
function handleBatchAutoRejectRequests(data) {
  try {
    var reqSs = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
    var reqSheet = reqSs.getSheetByName("XIN_OFF");
    if (!reqSheet || reqSheet.getLastRow() <= 1) {
      return sendSuccessResponse({ rejectedCount: 0 }, "Không có đơn nào để quét.");
    }

    _ensureXinOffExtendedHeaders(reqSheet);
    var lastRow = reqSheet.getLastRow();
    var lastCol = Math.max(reqSheet.getLastColumn(), 12);
    var values = reqSheet.getRange(1, 1, lastRow, lastCol).getValues();
    var rejectedCount = 0;

    // Chỉ quét 150 dòng mới nhất để nhanh & tránh đụng dữ liệu lịch sử cũ nhiều tháng trước
    var startIdx = Math.max(1, values.length - 150);
    for (var i = startIdx; i < values.length; i++) {
      var r = values[i];
      var curStatus = String(r[9] || "").toUpperCase().trim();
      if (curStatus && curStatus !== "CHỜ DUYỆT" && curStatus !== "PENDING") continue;

      var rawType = String(r[4] || "").toUpperCase().replace(/_/g, " ").trim();
      var reqType = (rawType.indexOf("LEN") !== -1 || rawType.indexOf("LÊN") !== -1) ? "XIN LÊN CA" : "XIN OFF";
      if (reqType !== "XIN OFF") continue;

      var rawDate = r[6];
      var compDate = "";
      if (rawDate instanceof Date) {
        compDate = Utilities.formatDate(rawDate, CONFIG.TIMEZONE, "yyyy-MM-dd");
      } else {
        var s = String(rawDate || "").trim();
        var m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
        compDate = m ? (m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2)) : s;
      }

      var evalRes = _evaluateLeavePolicy(reqType, compDate, r[8], r[5], r[10], new Date());
      if (!evalRes.valid) {
        reqSheet.getRange(i + 1, 10).setValue("TỰ ĐỘNG TỪ CHỐI");
        reqSheet.getRange(i + 1, 12).setValue(evalRes.summary);
        _revertRejectedOffInShift(reqSs, r[1], r[2], r[8]);
        rejectedCount++;
      }
    }

    return sendSuccessResponse(
      { rejectedCount: rejectedCount },
      rejectedCount > 0
        ? ("Hệ thống đã tự động từ chối " + rejectedCount + " đơn vi phạm quy định!")
        : "Tất cả các đơn đang chờ duyệt đều hợp lệ theo quy định."
    );
  } catch (err) {
    return sendErrorResponse("Lỗi quét đơn tự động: " + err.message);
  }
}
