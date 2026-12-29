
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return sendErrorResponse("No post data");
    }
    
    var data = JSON.parse(e.postData.contents);
    var action = data.action;
    var shiftId = data.shiftId || data.shift;
    
    // Auth Check for Admin Actions
    var adminActions = ["save", "save_reg_config", "reset_registrations", "reset_all_shifts", "sync_roster", "get_change_requests", "approve_change_request", "reject_change_request", "get_booking", "get_admin_logs", "get_salary_list", "get_registrations", "update_request_status", "batch_auto_reject_requests"];
    if (adminActions.indexOf(action) !== -1) {
      if (!verifyAdminToken(data.adminToken)) {
        return sendErrorResponse("Unauthorized. Vui lòng đăng nhập lại.", 401);
      }
    }
    
    if (!shiftId && action !== "request" && action !== "load_requests" && action !== "get_registration" && action !== "get_registrations" && action !== "request_item" && action !== "lookup_salary" && action !== "submit_complaint" && action !== "submit_registration" && action !== "submit_change_request" && adminActions.indexOf(action) === -1 && action !== "admin_login") {
      return sendErrorResponse("Missing shiftId");
    }
    
    var sheetName, sheet;
    if (shiftId && action !== "submit_registration" && action !== "get_registration" && action !== "get_registrations") {
      sheetName = "Ca_" + shiftId.replace(":", "").replace("-", "_");
      var ss = SpreadsheetApp.getActiveSpreadsheet();
      sheet = ss.getSheetByName(sheetName);
      if (!sheet) {
        sheet = ss.insertSheet(sheetName);
      }
    }

    // Routing
    switch (action) {
      case "save": return handleSave(data, shiftId, sheet);
      case "load":
      case "get_roster": return handleLoadRoster(shiftId, false);
      case "request": return handleRequest(data, shiftId, sheet);
      case "load_requests": return handleLoadRequests(data);
      case "update_request_status": return handleUpdateRequestStatus(data);
      case "batch_auto_reject_requests": return handleBatchAutoRejectRequests(data);
      case "get_change_requests": return handleGetChangeRequests(data, shiftId, sheet);
      case "approve_change_request": return handleApproveChangeRequest(data, shiftId, sheet);
      case "reject_change_request": return handleRejectChangeRequest(data, shiftId, sheet);
      case "get_booking": return handleGetBooking(data, shiftId, sheet);
      case "get_admin_logs": return handleGetAdminLogs(data, shiftId, sheet);
      case "get_salary_list": return handleGetSalaryList(data);
      case "request_item": return handleItemRequest(data);
      case "lookup_salary": return handleLookupSalary(data);
      case "submit_complaint": return handleSubmitComplaint(data);
      case "checkin": return handleCheckin(data, shiftId, sheet);
      case "submit_registration": return handleSubmitRegistration(data, shiftId, sheet);
      case "submit_change_request": return handleSubmitChangeRequest(data, shiftId, sheet);
      case "get_registration": return handleGetRegistration(data);
      case "get_registrations": return handleGetAllRegistrations(data);
      case "save_reg_config": return handleSaveRegConfig(data, shiftId, sheet);
      case "reset_registrations": return handleResetRegistrations(data, shiftId, sheet);
      case "reset_all_shifts": return handleResetAllShifts(data);
      case "sync_roster": return handleSyncRoster(data, shiftId, sheet);
      case "admin_login": return handleAdminLogin(data);
      default: return sendErrorResponse("Invalid action");
    }
  } catch (err) {
    return sendErrorResponse("Internal Server Error: " + err.message, 500);
  }
}


function doGet(e) {
  try {
    var action = e.parameter.action;
    var shiftId = e.parameter.shiftId || e.parameter.shift;
    
    // Auth Check for Admin Actions in GET
    var adminGetActions = ["get_shift_registrations", "get_registrations", "get_booking"];
    if (adminGetActions.indexOf(action) !== -1) {
      if (!verifyAdminToken(e.parameter.adminToken)) {
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Unauthorized" })).setMimeType(ContentService.MimeType.JSON);
      }
    }
    
    if ((action === "load" || action === "get_roster") && shiftId) {
      return handleLoadRoster(shiftId, true);
    }
    
    if (action === "load_requests") {
      try {
        var reqSs = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        var reqSheet = reqSs.getSheetByName("XIN_OFF");
        
        if (!reqSheet || reqSheet.getLastRow() <= 1) {
          return ContentService.createTextOutput(JSON.stringify([])).setMimeType(ContentService.MimeType.JSON);
        }
        var values = reqSheet.getDataRange().getValues();
        var result = [];
        for (var i = 1; i < values.length; i++) {
          var r = values[i];
          result.push({
            ts: r[0],
            empId: (r[1] || "").toString().toLowerCase().trim(),
            name: r[2],
            phone: r[3],
            type: r[4],
            reason: r[5],
            date: r[6],
            note: r[7]
          });
        }
        return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
      } catch (err) {
        return ContentService.createTextOutput(JSON.stringify({ error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }
    
    if (action === "get_registration") {
      try {
        var empIdSearch = (e.parameter.empId || "").toLowerCase().trim();
        var regSs = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        var allSheets = regSs.getSheets();
        var result = [];
        
        // Quét tất cả các sheet bắt đầu bằng "T[tháng]_", "LỊCHT" hoặc "DangKyLich"
        for (var s = 0; s < allSheets.length; s++) {
          var sheet = allSheets[s];
          var sName = sheet.getName();
          
          if (sName.match(/^T\d+_/) || sName.indexOf("LỊCHT") === 0 || sName === "DangKyLich") {
            if (sheet.getLastRow() <= 1) continue;
            var vals = sheet.getDataRange().getValues();
            var headers = vals[0];
            
            for (var ri = 1; ri < vals.length; ri++) {
              var rowId = (vals[ri][1] || "").toString().toLowerCase().trim();
              if (rowId !== empIdSearch) continue;
              
              var selections = [];
              for (var ci = 7; ci < headers.length; ci++) {
                selections.push({ label: headers[ci], choice: vals[ri][ci] || "OFF" });
              }
              
              result.push({
                empId: vals[ri][1],
                empName: vals[ri][2],
                shiftId: vals[ri][5],
                shiftLabel: vals[ri][6],
                selections: selections,
                timestamp: vals[ri][0]
              });
            }
          }
        }
        
        return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
      } catch(getRegErr) {
        return ContentService.createTextOutput(JSON.stringify({ error: getRegErr.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    if (action === "get_reg_config") {
      try {
        var configSheet = getConfigSheet();
        var configData = configSheet.getDataRange().getValues();
        var result = { regDateFrom: "", regDateTo: "", dateFrom: "", dateTo: "" };
        
        for (var i = 1; i < configData.length; i++) {
          var val = configData[i][1];
          var strVal = "";
          if (val) {
            if (val instanceof Date) {
              strVal = Utilities.formatDate(val, CONFIG.TIMEZONE, "yyyy-MM-dd");
            } else {
              strVal = val.toString().trim();
            }
          }
          if (configData[i][0] === "reg_date_from") {
            result.regDateFrom = strVal;
            result.dateFrom = strVal;
          }
          if (configData[i][0] === "reg_date_to") {
            result.regDateTo = strVal;
            result.dateTo = strVal;
          }
        }
        
        // Mặc định tháng 11 nếu chưa có cấu hình trong sheet
        if (!result.dateFrom) {
          result.dateFrom = "2026-11-01";
          result.regDateFrom = "2026-11-01";
        }
        if (!result.dateTo) {
          result.dateTo = "2026-11-15";
          result.regDateTo = "2026-11-15";
        }
        result.success = true;
        
        return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
      } catch(cfgErr) {
        return ContentService.createTextOutput(JSON.stringify({ error: cfgErr.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }

    if (action === "get_shift_registrations") {
      try {
        var shiftSearch = e.parameter.shiftId; 
        if (!shiftSearch) return ContentService.createTextOutput(JSON.stringify({ error: "Missing shiftId" })).setMimeType(ContentService.MimeType.JSON);
        
        var regSs = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
        var allSheets = regSs.getSheets();
        var periods = [];
        
        for (var s = 0; s < allSheets.length; s++) {
          var sheet = allSheets[s];
          var sName = sheet.getName();
          if (sName.indexOf("Ca_") === 0 || sName === "CONFIG" || sName === "AdminLogs" || sName === "ChangeRequests") continue;
          
          var vals = sheet.getDataRange().getValues();
          if (vals.length === 0) continue;
          var headersList = vals[0];
          
          if (headersList.length >= 7 && (headersList[5] === "Ca" || headersList[5] === "Shift") && (headersList[1] === "Mã NV" || headersList[1] === "MÃ NV" || headersList[1] === "M NV")) {
            var sShiftId = "";
            var match = sName.match(/^T\d+_(.+)_\d+$/);
            if (match) {
               sShiftId = match[1];
            } else if (vals.length > 1 && vals[1][5]) {
               sShiftId = vals[1][5];
            } else {
               var nm = sName.toLowerCase();
               if (nm.indexOf("os s") > -1) sShiftId = "06:00-15:00";
               else if (nm.indexOf("sáng") > -1 || nm.indexOf("sng") > -1) sShiftId = "06:00-11:00";
               else if (nm.indexOf("chiều") > -1 || nm.indexOf("chi?u") > -1) sShiftId = "13:00-22:00";
               else if (nm.indexOf("tối") > -1 || nm.indexOf("t?i") > -1) sShiftId = "18:00-22:00";
               else if (nm.indexOf("đêm") > -1 || nm.indexOf("dm") > -1) sShiftId = "22:00-06:00";
            }
            
            if (sShiftId === shiftSearch) {
                var periodName = sName;
                for (var hi = 0; hi < headersList.length; hi++) {
                  if (Object.prototype.toString.call(headersList[hi]) === '[object Date]') {
                    headersList[hi] = Utilities.formatDate(headersList[hi], CONFIG.TIMEZONE, 'dd/MM/yyyy');
                  } else if (headersList[hi]) {
                    headersList[hi] = headersList[hi].toString();
                  }
                }
                var result = [];
                for (var ri = 1; ri < vals.length; ri++) {
                  var r = vals[ri];
                  result.push({
                    timestamp: r[0],
                    empId: r[1],
                    name: r[2],
                    phone: r[3],
                    choices: r.slice(7)
                  });
                }
                periods.push({
                  id: sName,
                  name: periodName,
                  headers: headersList.slice(7),
                  data: result
                });
            }
          }
        }
        
        return ContentService.createTextOutput(JSON.stringify({ periods: periods })).setMimeType(ContentService.MimeType.JSON);
        
      } catch (err) {
        return ContentService.createTextOutput(JSON.stringify({ error: err.toString() })).setMimeType(ContentService.MimeType.JSON);
      }
    }



    if (action === "get_registrations") {
      return handleGetAllRegistrations(e.parameter);
    }

    if (action === "get_booking") {
      return handleGetBooking(e.parameter);
    }

    // Pre-flight check (CORS ping)
    return ContentService.createTextOutput(JSON.stringify({ status: "AGR API is running" })).setMimeType(ContentService.MimeType.JSON);
    
  } catch (e) {
    return ContentService.createTextOutput(JSON.stringify({ error: "Server Error: " + e.toString() })).setMimeType(ContentService.MimeType.JSON);
  }
}

// ==========================================
// TỰ ĐỘNG HÓA 00:00 (Auto-Scheduler)
// Chạy hàm này qua Trigger vào 00:00 - 01:00 hàng ngày
// ==========================================

function onEdit(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  var sheetName = sheet.getName();
  
  // Chỉ ghi nhận nếu sửa trên các sheet Lịch Làm Việc
  if (sheetName.match(/^T\d+_/) || sheetName.indexOf("LỊCHT") === 0 || sheetName.indexOf("Ca_") === 0 || sheetName.indexOf("DangKyLich") === 0) {
    try {
      var ss = e.source;
      var logSheet = ss.getSheetByName("AdminLogs");
      if (!logSheet) {
        logSheet = ss.insertSheet("AdminLogs");
        logSheet.appendRow(["Thời Gian", "Người Sửa", "Tên Sheet", "Vị Trí (Ô)", "Dữ Liệu Cũ", "Dữ Liệu Mới"]);
        logSheet.getRange("A1:F1").setFontWeight("bold").setBackground("#d9ead3");
        logSheet.setFrozenRows(1);
      }
      
      var timestamp = new Date().toISOString();
      var user = e.user ? e.user.getEmail() : "Admin/User Khuyết Danh";
      if (!user || user === "") user = "Admin/User Khuyết Danh";
      var cell = e.range.getA1Notation();
      var oldVal = e.oldValue !== undefined ? e.oldValue : "(Trống)";
      var newVal = e.value !== undefined ? e.value : "(Xóa)";
      
      // Chèn lên đầu danh sách log (dòng 2)
      logSheet.insertRowAfter(1);
      logSheet.getRange(2, 1, 1, 6).setValues([[
        timestamp,
        user,
        sheetName,
        cell,
        oldVal,
        newVal
      ]]);
      
    } catch(err) {
      // Bỏ qua nếu có lỗi ghi log
    }
  }
}
