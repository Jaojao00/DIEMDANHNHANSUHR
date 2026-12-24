/**
 * TẠO TRANG DASHBOARD THỐNG KÊ ĐĂNG KÝ LỊCH THÁNG 01/2027 (01/01 - 15/01)
 * - Tự động nối công thức thời gian thực (COUNTIF / COUNTA / SUM / AVERAGE) từ 5 sheet T1_*_0115
 * - Tự dựng KPI tổng quan, Bảng 1 (Thống kê theo Ca), Bảng 2 (So sánh theo từng Ngày),
 *   Heatmap màu điều kiện và 2 Biểu đồ trực quan.
 * - Thêm menu "📊 AGARI HR" ngay trên thanh công cụ Google Sheets để bấm chạy bất cứ lúc nào.
 */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("📊 AGARI HR")
      .addItem("🔄 Tạo / Cập Nhật DASHBOARD Tháng 1/2027 (01-15)", "buildDashboard_T1_2027")
      .addSeparator()
      .addItem("🩺 Kiểm Tra Sức Khỏe Google Sheets (Chỉ Đọc)", "auditSpreadsheetHealth")
      .addItem("🧹 Dọn Dẹp An Toàn Tab Cũ (Có Backup)", "safeCleanupOldSheets")
      .addToUi();
  } catch (e) {}
}

function buildDashboard_T1_2027() {
  var ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  var dash = ss.getSheetByName("DASHBOARD");
  if (!dash) {
    dash = ss.insertSheet("DASHBOARD", 0);
  }

  // Xóa toàn bộ nội dung, định dạng, biểu đồ và quy tắc màu cũ trên tab DASHBOARD
  dash.clear();
  dash.clearConditionalFormatRules();
  var oldCharts = dash.getCharts();
  for (var c = 0; c < oldCharts.length; c++) {
    dash.removeChart(oldCharts[c]);
  }

  // Đảm bảo đủ cột (20 cột A..T) và hàng (42 hàng)
  if (dash.getMaxColumns() < 20) {
    dash.insertColumnsAfter(dash.getMaxColumns(), 20 - dash.getMaxColumns());
  }
  if (dash.getMaxRows() < 42) {
    dash.insertRowsAfter(dash.getMaxRows(), 42 - dash.getMaxRows());
  }

  dash.setHiddenGridlines(true);

  var shifts = [
    { label: "Ca Tối (18:00 - 22:00)", shortLabel: "Ca Tối (18-22h)", sheet: "T1_18:00-22:00_0115" },
    { label: "Ca Đêm (22:00 - 06:00)", shortLabel: "Ca Đêm (22-06h)", sheet: "T1_22:00-06:00_0115" },
    { label: "Ca Sáng (06:00 - 11:00)", shortLabel: "Ca Sáng (06-11h)", sheet: "T1_06:00-11:00_0115" },
    { label: "Ca OS Sáng (06:00 - 15:00)", shortLabel: "Ca OS Sáng (06-15h)", sheet: "T1_06:00-15:00_0115" },
    { label: "Ca Chiều (13:00 - 22:00)", shortLabel: "Ca Chiều (13-22h)", sheet: "T1_13:00-22:00_0115" }
  ];

  // Tìm sheet nguồn đầu tiên có tồn tại để lấy tiêu đề 15 ngày (H1:V1)
  var refSheetName = shifts[0].sheet;
  for (var sIdx = 0; sIdx < shifts.length; sIdx++) {
    if (ss.getSheetByName(shifts[sIdx].sheet)) {
      refSheetName = shifts[sIdx].sheet;
      break;
    }
  }

  // ==================== 1. HEADER BANNER (HÀNG 1-2) ====================
  dash.getRange("A1:J1").merge()
    .setValue("📊 DASHBOARD THỐNG KÊ ĐĂNG KÝ LỊCH LÀM VIỆC – THÁNG 01/2027 (01/01 – 15/01)")
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setFontFamily("Arial")
    .setFontSize(14)
    .setFontWeight("bold")
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("left");
  dash.setRowHeight(1, 38);

  var updatedStr = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "HH:mm dd/MM/yyyy");
  dash.getRange("A2:J2").merge()
    .setValue("Kho SW SOC Bình Minh • AGARI HR • Công thức liên kết thời gian thực từ 5 sheet T1_*_0115 • Khởi tạo lúc: " + updatedStr)
    .setBackground("#1E293B")
    .setFontColor("#CBD5E1")
    .setFontFamily("Arial")
    .setFontSize(9)
    .setFontStyle("italic")
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("left");
  dash.setRowHeight(2, 22);
  dash.setRowHeight(3, 10);

  // ==================== 2. 5 THẺ KPI TỔNG QUAN (HÀNG 4-5) ====================
  var kpis = [
    { rangeLabel: "A4:B4", rangeVal: "A5:B5", title: "👥 TỔNG LƯỢT ĐĂNG KÝ", formula: "=SUM(C9:C13)", bg: "#EFF6FF", border: "#3B82F6", color: "#1D4ED8", fmt: "#,##0" },
    { rangeLabel: "C4:D4", rangeVal: "C5:D5", title: "✅ TỔNG LƯỢT ĐI LÀM (WORK)", formula: "=SUM(F9:F13)", bg: "#ECFDF5", border: "#10B981", color: "#047857", fmt: "#,##0" },
    { rangeLabel: "E4:F4", rangeVal: "E5:F5", title: "📈 TRUNG BÌNH NV / NGÀY", formula: "=IFERROR(ROUND(AVERAGE(G18:G32),1),0)", bg: "#F5F3FF", border: "#8B5CF6", color: "#6D28D9", fmt: "#,##0.0" },
    { rangeLabel: "G4:H4", rangeVal: "G5:H5", title: "🔥 NGÀY ĐÔNG NHẤT", formula: '=IF(MAX(G18:G32)=0,"Chưa có",INDEX(A18:A32,MATCH(MAX(G18:G32),G18:G32,0))&" ("&MAX(G18:G32)&" NV)")', bg: "#FEF2F2", border: "#D90012", color: "#B91C1C", fmt: "@" },
    { rangeLabel: "I4:J4", rangeVal: "I5:J5", title: "⚠️ NGÀY ÍT NHẤT", formula: '=IF(MAX(G18:G32)=0,"Chưa có",INDEX(A18:A32,MATCH(MIN(G18:G32),G18:G32,0))&" ("&MIN(G18:G32)&" NV)")', bg: "#FFFBEB", border: "#F59E0B", color: "#B45309", fmt: "@" }
  ];

  dash.setRowHeight(4, 22);
  dash.setRowHeight(5, 34);
  for (var k = 0; k < kpis.length; k++) {
    var kp = kpis[k];
    dash.getRange(kp.rangeLabel).merge()
      .setValue(kp.title)
      .setBackground(kp.bg)
      .setFontColor("#475569")
      .setFontSize(8.5)
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setVerticalAlignment("bottom")
      .setBorder(true, true, false, true, false, false, kp.border, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);

    dash.getRange(kp.rangeVal).merge()
      .setFormula(kp.formula)
      .setNumberFormat(kp.fmt)
      .setBackground(kp.bg)
      .setFontColor(kp.color)
      .setFontSize(kp.fmt === "@" ? 10 : 15)
      .setFontWeight("bold")
      .setHorizontalAlignment("center")
      .setVerticalAlignment("middle")
      .setBorder(false, true, true, true, false, false, kp.border, SpreadsheetApp.BorderStyle.SOLID_MEDIUM);
  }
  dash.setRowHeight(6, 12);

  // ==================== 3. BẢNG 1: THỐNG KÊ TỔNG HỢP THEO CA (HÀNG 7-14) ====================
  dash.getRange("A7:J7").merge()
    .setValue("📌 BẢNG 1: THỐNG KÊ TỔNG HỢP ĐĂNG KÝ THEO TỪNG CA (01/01 – 15/01/2027)")
    .setBackground("#D90012")
    .setFontColor("#FFFFFF")
    .setFontSize(10.5)
    .setFontWeight("bold")
    .setVerticalAlignment("middle");
  dash.setRowHeight(7, 26);

  var t1Headers = [
    "Ca Làm Việc",
    "Sheet Dữ Liệu",
    "Tổng NV ĐK",
    "OS Nam",
    "OS Nữ",
    "Lượt Đi Làm (WORK)",
    "Lượt Nghỉ (OFF)",
    "Tỷ Lệ Đi Làm",
    "TB NV / Ngày",
    "Tỷ Trọng Ca"
  ];
  dash.getRange("A8:J8").setValues([t1Headers])
    .setBackground("#1E293B")
    .setFontColor("#FFFFFF")
    .setFontSize(9.5)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrap(true);
  dash.setRowHeight(8, 28);

  for (var i = 0; i < shifts.length; i++) {
    var r = 9 + i;
    var shName = shifts[i].sheet;
    var exists = !!ss.getSheetByName(shName);
    var ref = "'" + shName + "'";

    dash.setRowHeight(r, 24);
    var rowBg = (i % 2 === 0) ? "#FFFFFF" : "#F8FAFC";
    dash.getRange(r, 1, 1, 10).setBackground(rowBg).setVerticalAlignment("middle");

    dash.getRange(r, 1).setValue(shifts[i].label).setFontWeight("bold").setFontColor("#0F172A");
    dash.getRange(r, 2).setValue(shName).setFontColor("#64748B").setFontSize(8.5);

    if (exists) {
      dash.getRange(r, 3).setFormula("=COUNTA(" + ref + "!B2:B)").setNumberFormat("#,##0");
      dash.getRange(r, 4).setFormula('=COUNTIF(' + ref + '!E2:E,"*NAM*")').setNumberFormat("#,##0");
      dash.getRange(r, 5).setFormula('=COUNTIF(' + ref + '!E2:E,"*NỮ*")+COUNTIF(' + ref + '!E2:E,"*NU*")').setNumberFormat("#,##0");
      dash.getRange(r, 6).setFormula('=COUNTIF(' + ref + '!H2:V,"WORK")').setNumberFormat("#,##0").setFontWeight("bold").setFontColor("#047857");
      dash.getRange(r, 7).setFormula('=COUNTIF(' + ref + '!H2:V,"OFF")').setNumberFormat("#,##0").setFontColor("#B91C1C");
    } else {
      dash.getRange(r, 3, 1, 5).setValues([[0, 0, 0, 0, 0]]).setNumberFormat("#,##0");
    }

    dash.getRange(r, 8).setFormula("=IF(F" + r + "+G" + r + "=0,0,F" + r + "/(F" + r + "+G" + r + "))").setNumberFormat("0.0%");
    dash.getRange(r, 9).setFormula("=ROUND(F" + r + "/15,1)").setNumberFormat("#,##0.0").setFontWeight("bold");
    dash.getRange(r, 10).setFormula("=IF($F$14=0,0,F" + r + "/$F$14)").setNumberFormat("0.0%");
    dash.getRange(r, 3, 1, 8).setHorizontalAlignment("center");
  }

  // Hàng Tổng Cộng Bảng 1 (Hàng 14)
  dash.setRowHeight(14, 26);
  dash.getRange("A14:B14").merge().setValue("TỔNG CỘNG TOÀN KHO (5 CA)").setHorizontalAlignment("left");
  dash.getRange("C14").setFormula("=SUM(C9:C13)").setNumberFormat("#,##0");
  dash.getRange("D14").setFormula("=SUM(D9:D13)").setNumberFormat("#,##0");
  dash.getRange("E14").setFormula("=SUM(E9:E13)").setNumberFormat("#,##0");
  dash.getRange("F14").setFormula("=SUM(F9:F13)").setNumberFormat("#,##0");
  dash.getRange("G14").setFormula("=SUM(G9:G13)").setNumberFormat("#,##0");
  dash.getRange("H14").setFormula("=IF(F14+G14=0,0,F14/(F14+G14))").setNumberFormat("0.0%");
  dash.getRange("I14").setFormula("=ROUND(F14/15,1)").setNumberFormat("#,##0.0");
  dash.getRange("J14").setFormula("=IF(F14=0,0,SUM(J9:J13))").setNumberFormat("0.0%");
  dash.getRange("A14:J14")
    .setBackground("#E2E8F0")
    .setFontColor("#0F172A")
    .setFontWeight("bold")
    .setVerticalAlignment("middle");
  dash.getRange("C14:J14").setHorizontalAlignment("center");
  dash.getRange("A8:J14").setBorder(true, true, true, true, true, true, "#CBD5E1", SpreadsheetApp.BorderStyle.SOLID);

  dash.setRowHeight(15, 14);

  // ==================== 4. BẢNG 2: SO SÁNH ĐĂNG KÝ ĐI LÀM THEO TỪNG NGÀY (HÀNG 16-33) ====================
  dash.getRange("A16:J16").merge()
    .setValue("📅 BẢNG 2: SO SÁNH SỐ LƯỢNG NHÂN SỰ ĐĂNG KÝ ĐI LÀM (WORK) THEO TỪNG NGÀY (01/01 – 15/01/2027)")
    .setBackground("#0F172A")
    .setFontColor("#FFFFFF")
    .setFontSize(10.5)
    .setFontWeight("bold")
    .setVerticalAlignment("middle");
  dash.setRowHeight(16, 26);

  var t2Headers = [
    "Ngày Làm Việc",
    shifts[0].shortLabel,
    shifts[1].shortLabel,
    shifts[2].shortLabel,
    shifts[3].shortLabel,
    shifts[4].shortLabel,
    "TỔNG ĐI LÀM",
    "Tổng OFF",
    "So Với Hôm Trước",
    "Tỷ Lệ Đi Làm"
  ];
  dash.getRange("A17:J17").setValues([t2Headers])
    .setBackground("#1E293B")
    .setFontColor("#FFFFFF")
    .setFontSize(9.5)
    .setFontWeight("bold")
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrap(true);
  dash.setRowHeight(17, 28);

  var dateCols = ["H", "I", "J", "K", "L", "M", "N", "O", "P", "Q", "R", "S", "T", "U", "V"];
  for (var d = 0; d < dateCols.length; d++) {
    var rowIdx = 18 + d;
    var colLetter = dateCols[d];
    dash.setRowHeight(rowIdx, 23);

    var dBg = (d % 2 === 0) ? "#FFFFFF" : "#F8FAFC";
    dash.getRange(rowIdx, 1, 1, 10).setBackground(dBg).setVerticalAlignment("middle");

    // Cột A: Lấy trực tiếp tiêu đề ngày từ sheet tham chiếu
    dash.getRange(rowIdx, 1)
      .setFormula("='" + refSheetName + "'!" + colLetter + "1")
      .setFontWeight("bold")
      .setFontColor("#0F172A");

    // Cột B..F: Đếm WORK cho từng ca trong đúng cột ngày colLetter
    var offParts = [];
    for (var s = 0; s < shifts.length; s++) {
      var shN = shifts[s].sheet;
      if (ss.getSheetByName(shN)) {
        dash.getRange(rowIdx, 2 + s)
          .setFormula('=COUNTIF(\'' + shN + '\'!' + colLetter + '$2:' + colLetter + ',"WORK")')
          .setNumberFormat("#,##0");
        offParts.push('COUNTIF(\'' + shN + '\'!' + colLetter + '$2:' + colLetter + ',"OFF")');
      } else {
        dash.getRange(rowIdx, 2 + s).setValue(0).setNumberFormat("#,##0");
      }
    }

    // Cột G: Tổng đi làm toàn kho trong ngày
    dash.getRange(rowIdx, 7)
      .setFormula("=SUM(B" + rowIdx + ":F" + rowIdx + ")")
      .setNumberFormat("#,##0")
      .setFontWeight("bold")
      .setFontColor("#0F172A");

    // Cột H: Tổng OFF toàn kho trong ngày
    dash.getRange(rowIdx, 8)
      .setFormula(offParts.length ? ("=" + offParts.join("+")) : "=0")
      .setNumberFormat("#,##0")
      .setFontColor("#B91C1C");

    // Cột I: Chênh lệch so với ngày liền trước
    if (d === 0) {
      dash.getRange(rowIdx, 9).setValue(0).setNumberFormat('+#,##0;-#,##0;"—"').setFontColor("#64748B");
    } else {
      dash.getRange(rowIdx, 9)
        .setFormula("=G" + rowIdx + "-G" + (rowIdx - 1))
        .setNumberFormat('+#,##0;-#,##0;"0"')
        .setFontWeight("bold");
    }

    // Cột J: Tỷ lệ đi làm trong ngày
    dash.getRange(rowIdx, 10)
      .setFormula("=IF(G" + rowIdx + "+H" + rowIdx + "=0,0,G" + rowIdx + "/(G" + rowIdx + "+H" + rowIdx + "))")
      .setNumberFormat("0.0%");

    dash.getRange(rowIdx, 2, 1, 9).setHorizontalAlignment("center");
  }

  // Hàng Tổng & Trung bình 15 ngày (Hàng 33 & 34)
  dash.setRowHeight(33, 25);
  dash.getRange("A33").setValue("TỔNG 15 NGÀY").setFontWeight("bold");
  for (var col = 2; col <= 8; col++) {
    var cLet = String.fromCharCode(64 + col);
    dash.getRange(33, col).setFormula("=SUM(" + cLet + "18:" + cLet + "32)").setNumberFormat("#,##0");
  }
  dash.getRange("I33").setValue("—");
  dash.getRange("J33").setFormula("=IF(G33+H33=0,0,G33/(G33+H33))").setNumberFormat("0.0%");
  dash.getRange("A33:J33").setBackground("#E2E8F0").setFontColor("#0F172A").setFontWeight("bold").setVerticalAlignment("middle");
  dash.getRange("B33:J33").setHorizontalAlignment("center");

  dash.setRowHeight(34, 24);
  dash.getRange("A34").setValue("TRUNG BÌNH / NGÀY").setFontWeight("bold");
  for (var colA = 2; colA <= 8; colA++) {
    var cLetA = String.fromCharCode(64 + colA);
    dash.getRange(34, colA).setFormula("=ROUND(AVERAGE(" + cLetA + "18:" + cLetA + "32),1)").setNumberFormat("#,##0.0");
  }
  dash.getRange("I34").setValue("—");
  dash.getRange("J34").setFormula("=IFERROR(AVERAGE(J18:J32),0)").setNumberFormat("0.0%");
  dash.getRange("A34:J34").setBackground("#F1F5F9").setFontColor("#334155").setFontWeight("bold").setVerticalAlignment("middle");
  dash.getRange("B34:J34").setHorizontalAlignment("center");

  dash.getRange("A17:J34").setBorder(true, true, true, true, true, true, "#CBD5E1", SpreadsheetApp.BorderStyle.SOLID);

  // ==================== 5. ĐỊNH DẠNG MÀU ĐIỀU KIỆN (HEATMAP) ====================
  var rules = [];

  // Heatmap xanh cho tổng đi làm mỗi ngày (G18:G32)
  rules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .setGradientMinpointWithValue("#FEF2F2", SpreadsheetApp.InterpolationType.MIN, "")
      .setGradientMidpointWithValue("#FEF9C3", SpreadsheetApp.InterpolationType.PERCENTILE, "50")
      .setGradientMaxpointWithValue("#BBF7D0", SpreadsheetApp.InterpolationType.MAX, "")
      .setRanges([dash.getRange("G18:G32")])
      .build()
  );

  // Màu xanh/đỏ cho cột chênh lệch so với hôm trước (I19:I32)
  rules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .whenNumberGreaterThan(0)
      .setFontColor("#047857")
      .setBackground("#ECFDF5")
      .setRanges([dash.getRange("I19:I32")])
      .build()
  );
  rules.push(
    SpreadsheetApp.newConditionalFormatRule()
      .whenNumberLessThan(0)
      .setFontColor("#B91C1C")
      .setBackground("#FEF2F2")
      .setRanges([dash.getRange("I19:I32")])
      .build()
  );

  dash.setConditionalFormatRules(rules);

  // ==================== 6. CHỈNH ĐỘ RỘNG CỘT GỌN ĐẸP ====================
  var colWidths = [215, 130, 120, 115, 135, 130, 115, 95, 125, 105];
  for (var w = 0; w < colWidths.length; w++) {
    dash.setColumnWidth(w + 1, colWidths[w]);
  }
  dash.setColumnWidth(11, 20); // Cột K làm khoảng đệm cho biểu đồ

  // ==================== 7. 2 BIỂU ĐỒ TRỰC QUAN (CỘT L - T) ====================
  // Biểu đồ 1: So sánh số lượng đăng ký ĐI LÀM theo từng ngày giữa 5 ca
  var chartDaily = dash.newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .addRange(dash.getRange("A17:F32"))
    .setMergeStrategy(Charts.ChartMergeStrategy.MERGE_COLUMNS)
    .setTransposeRowsAndColumns(false)
    .setNumHeaders(1)
    .setOption("isStacked", true)
    .setOption("title", "So Sánh Nhân Sự Đăng Ký ĐI LÀM Theo Từng Ngày (01/01 – 15/01/2027)")
    .setOption("titleTextStyle", { fontSize: 12, bold: true, color: "#0F172A" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 9.5 } })
    .setOption("hAxis", { slantedText: true, slantedTextAngle: 45, textStyle: { fontSize: 8.5 } })
    .setOption("vAxis", { title: "Số nhân sự (WORK)", minValue: 0, textStyle: { fontSize: 9 } })
    .setOption("colors", ["#D90012", "#1E40AF", "#059669", "#D97706", "#7C3AED"])
    .setOption("width", 660)
    .setOption("height", 370)
    .setPosition(4, 12, 0, 0)
    .build();
  dash.insertChart(chartDaily);

  // Biểu đồ 2: Tổng hợp số NV đăng ký & TB NV/ngày theo từng Ca
  var chartShifts = dash.newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(dash.getRange("A8:A13"))
    .addRange(dash.getRange("C8:C13"))
    .addRange(dash.getRange("I8:I13"))
    .setNumHeaders(1)
    .setOption("title", "So Sánh Tổng NV Đăng Ký & Quân Số TB/Ngày Theo Ca")
    .setOption("titleTextStyle", { fontSize: 12, bold: true, color: "#0F172A" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 9.5 } })
    .setOption("colors", ["#0F172A", "#D90012"])
    .setOption("width", 660)
    .setOption("height", 320)
    .setPosition(21, 12, 0, 0)
    .build();
  dash.insertChart(chartShifts);

  // Đưa tab DASHBOARD lên đầu & focus vào ô A1
  ss.setActiveSheet(dash);
  dash.setActiveSelection("A1");

  Logger.log("✅ Đã khởi tạo thành công trang DASHBOARD Tháng 01/2027 (01/01 – 15/01)!");
  return "OK";
}
