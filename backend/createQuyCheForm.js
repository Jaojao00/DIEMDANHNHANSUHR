/**
 * TỰ ĐỘNG TẠO GOOGLE FORM QUY CHẾ LÀM VIỆC MỚI (CHUẨN 2026 - AGARI HR)
 * Hướng dẫn: Mở Apps Script Editor -> chọn hàm createQuyCheForm -> bấm Chạy (Run).
 * Link biểu mẫu mới (gửi nhân viên) và Link chỉnh sửa sẽ hiển thị ngay trong Nhật ký thực thi (Execution Log).
 */
function createQuyCheForm() {
  var formTitle = "QUY ĐỊNH & CAM KẾT QUY CHẾ LÀM VIỆC – KHO SW SOC BÌNH MINH (AGARI HR)";
  var form = FormApp.create(formTitle);

  form.setTitle(formTitle);
  form.setDescription(
    "📞 Liên hệ khẩn cấp: (+84) 0586.482.344 | Email: nvtai20020405@gmail.com\n" +
    "🌐 Cổng Đăng Ký Lịch & Điểm Danh chính thức: https://diemdanhnhansuhr.vercel.app/\n\n" +
    "⚠️ YÊU CẦU TẤT CẢ NHÂN SỰ LÀM VIỆC TẠI KHO SW SOC BÌNH MINH BẮT BUỘC ĐỌC KỸ VÀ TUÂN THỦ:\n" +
    "• Nghỉ không phép: Cắt lịch làm việc và trừ 280.000đ/trường hợp.\n" +
    "• Nghỉ ngang: Không thanh toán lương những ngày làm việc trước đó."
  );

  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setLimitOneResponsePerUser(false);
  form.setProgressBar(true);
  form.setConfirmationMessage(
    "✅ Cảm ơn bạn đã hoàn tất bản Cam Kết Quy Chế Làm Việc của Công ty TNHH AGARI!\n" +
    "Vui lòng thực hiện Đăng ký lịch & Điểm danh hằng ngày tại: https://diemdanhnhansuhr.vercel.app/"
  );

  // ==================== PHẦN 1: THÔNG TIN NHÂN SỰ ====================
  form.addSectionHeaderItem()
    .setTitle("PHẦN I. THÔNG TIN CÁ NHÂN NHÂN SỰ")
    .setHelpText("Vui lòng điền chính xác 100% thông tin để hệ thống đối chiếu hồ sơ và tính lương.");

  // 1. Mã OPS
  var opsValidation = FormApp.createTextValidation()
    .setHelpText("Mã OPS không hợp lệ! Nhập đúng dạng OPS + 4 đến 6 chữ số (Ví dụ: OPS170621).")
    .requireTextMatchesPattern("^[Oo][Pp][Ss]\\d{4,6}$")
    .build();
  form.addTextItem()
    .setTitle("MÃ OPS")
    .setHelpText("Ví dụ: OPS170621 (viết liền, không dấu cách)")
    .setValidation(opsValidation)
    .setRequired(true);

  // 2. Họ và tên
  form.addTextItem()
    .setTitle("HỌ VÀ TÊN (VIẾT IN HOA)")
    .setHelpText("Ví dụ: NGUYỄN VĂN AN")
    .setRequired(true);

  // 3. Ca làm việc (5 ca chuẩn hệ thống AGARI HR)
  form.addMultipleChoiceItem()
    .setTitle("BẠN ĐANG LÀM VIỆC Ở CA NÀO?")
    .setChoiceValues([
      "18:00 - 22:00 (Ca Tối)",
      "22:00 - 06:00 (Ca Đêm)",
      "06:00 - 11:00 (Ca Sáng)",
      "06:00 - 15:00 (Ca OS Sáng)",
      "13:00 - 22:00 (Ca Chiều)"
    ])
    .setRequired(true);

  // 4. Số CCCD
  var cccdValidation = FormApp.createTextValidation()
    .setHelpText("Vui lòng nhập đúng số CCCD (từ 9 đến 12 chữ số, không dấu cách).")
    .requireTextMatchesPattern("^\\d{9,12}$")
    .build();
  form.addTextItem()
    .setTitle("SỐ CĂN CƯỚC CÔNG DÂN (CCCD)")
    .setHelpText("Nhập chính xác 12 chữ số trên thẻ CCCD")
    .setValidation(cccdValidation)
    .setRequired(true);

  // 5. Số điện thoại
  var phoneValidation = FormApp.createTextValidation()
    .setHelpText("Số điện thoại không hợp lệ! Vui lòng nhập đúng 10-11 chữ số bắt đầu bằng số 0.")
    .requireTextMatchesPattern("^0\\d{9,10}$")
    .build();
  form.addTextItem()
    .setTitle("SỐ ĐIỆN THOẠI / ZALO (PHẢI LIÊN LẠC ĐƯỢC)")
    .setHelpText("Ví dụ: 0912345678")
    .setValidation(phoneValidation)
    .setRequired(true);

  // 6. Phân loại nhân sự
  form.addMultipleChoiceItem()
    .setTitle("PHÂN LOẠI NHÂN SỰ HIỆN TẠI")
    .setChoiceValues(["OS", "BPO", "S-BPO"])
    .setRequired(true);

  // ==================== PHẦN 2: QUY ĐỊNH & CHẾ TÀI ====================
  form.addPageBreakItem()
    .setTitle("PHẦN II. NỘI QUY, QUY ĐỊNH & CHẾ TÀI LÀM VIỆC")
    .setHelpText("Vui lòng đọc kỹ từng điều khoản và tick xác nhận bên dưới.");

  // Điều 1
  form.addMultipleChoiceItem()
    .setTitle("1. CAM KẾT NỘI QUY VỀ GIỜ GIẤC, THÁI ĐỘ & ĐẠO ĐỨC LÀM VIỆC")
    .setHelpText(
      "1. Đi – về đúng giờ theo quy định của kho SW SOC: Có mặt trước 15 phút để điểm danh.\n" +
      "   • Đi trễ lần 1: Nhắc nhở.\n" +
      "   • Đi trễ lần 2: Phạt 1 ngày công và lập biên bản.\n" +
      "   • Đi trễ lần 3: Phạt 1 ngày công, lập biên bản và ngưng hợp tác.\n" +
      "2. Tuân thủ quy định đồng phục: Mang giày bít mũi, mặc áo phản quang công ty cấp ngay khi bước vào khu vực kho.\n" +
      "3. Đồ đạc, tư trang cá nhân: Tự bảo quản bên ngoài hoặc để ở nhà, không mang vào khu vực làm việc.\n" +
      "4. Giữ gìn vệ sinh chung nơi làm việc.\n" +
      "5. Thái độ hòa nhã, vui vẻ; tuân thủ sự điều phối và sắp xếp công việc của Quản lý AGARI cũng như Quản lý (được ủy quyền) bên khách hàng SPX SOC.\n" +
      "6. Trung thực, có lối sống lành mạnh; không có hành vi trộm cắp, gian lận; không có tiền án, tiền sự.\n" +
      "7. Không cãi vã, tranh luận, gây gổ hay đánh nhau trong và ngoài kho. Mọi vấn đề phát sinh phải báo ngay Quản lý có thẩm quyền xử lý.\n" +
      "8. Không tự ý quay chụp, đăng tải thông tin hoặc hình ảnh sai lệch về công ty và nơi làm việc.\n" +
      "9. Tuyệt đối không có mùi rượu/bia khi vào ca làm việc – nếu phát hiện sẽ lập biên bản, phạt 1 ngày công và cắt lịch làm việc 1 tuần."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 2
  form.addMultipleChoiceItem()
    .setTitle("2. CAM KẾT VỀ AN TOÀN LAO ĐỘNG & CHẾ TÀI TRONG KHO")
    .setHelpText(
      "1. Trong quá trình xuất xe, không được mang theo dây rút vào thùng xe.\n" +
      "2. Tuyệt đối không ngồi nghỉ mệt hoặc nằm trong thùng xe. Chỉ ngồi nghỉ ở khu vực bên ngoài có camera quan sát.\n" +
      "3. Không ngồi lên băng chuyền tại vị trí xả cũng như bất kỳ vị trí nào khác trong kho.\n" +
      "4. Tuyệt đối KHÔNG hút thuốc trong KHU VỰC LÀM VIỆC KHO và NHÀ VỆ SINH KHO (Vi phạm: OFF mã ngay lập tức và truy thu đền bù 5.000.000đ/nhân sự).\n" +
      "5. Tuân thủ nghiêm an toàn lao động khi làm việc; không khều móc, đùa giỡn hoặc gây nguy hiểm cho bản thân và đồng nghiệp.\n" +
      "6. Nhân sự tại vị trí XẢ phải tập trung hoàn thành đúng phần việc, không đùa giỡn nói chuyện làm trễ nải, ứ hàng trên chuyền (Vi phạm: TRỪ 1 NGÀY CÔNG)."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 3
  form.addMultipleChoiceItem()
    .setTitle("3. QUY ĐỊNH VỀ VIỆC XIN VỀ GIỮA CA")
    .setHelpText(
      "1. Chỉ xem xét xin về giữa ca đối với trường hợp bất khả kháng phát sinh đột xuất từ gia đình (tang chế, cấp cứu/nhập viện, sự cố khẩn cấp) và PHẢI cung cấp hình ảnh/chứng từ xác minh.\n" +
      "2. Không duyệt xin về giữa ca với lý do cá nhân (ví dụ: mệt, bệnh trong ca). Nếu cảm thấy sức khỏe không đảm bảo, nhân sự phải chủ động xin OFF trước giờ vào ca ít nhất 8 tiếng.\n" +
      "3. Xử phạt: Trường hợp tự ý bỏ về giữa ca đối với OS bị TRỪ 140.000đ/LẦN."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 4
  form.addMultipleChoiceItem()
    .setTitle("4. QUY ĐỊNH VỀ ĐĂNG KÝ LỊCH & XIN OFF (XIN NGHỈ)")
    .setHelpText(
      "1. Sắp xếp lịch làm việc: Tất cả nhân sự đi làm đều thông qua sự điều phối của Quản lý AGARI (dữ liệu lấy từ cổng Đăng Ký Lịch định kỳ tại https://diemdanhnhansuhr.vercel.app/). Tuyệt đối KHÔNG tự ý đổi hoặc thế người.\n" +
      "2. Quy trình Xin OFF: Gửi đơn trực tiếp trên Web AGARI HR (mục Xin Nghỉ / Off) và báo Quản lý khi cần thiết.\n" +
      "3. Khung giờ tiếp nhận đơn Xin OFF: Từ 06:00 đến 18:00 hàng ngày (trừ các ngày cao điểm hệ thống có thông báo khóa cổng Xin Off).\n" +
      "4. Tới sát giờ đi làm mới báo OFF (bất kể lý do): Cho nghỉ (OFF) liên tục 4 ngày.\n" +
      "5. Nghỉ không phép (không báo trước): Cắt lịch làm việc 2 tuần hoặc ngưng hợp tác ngay lập tức và TRỪ 280.000đ/trường hợp.\n" +
      "6. Ưu tiên xếp lịch cho các bạn đi làm đều, đúng giờ và năng suất tốt.\n" +
      "7. Mọi trường hợp Xin OFF chỉ hợp lệ khi có sự đồng ý của Admin/Quản lý ca trực (mỗi ca luôn có 2 Admin phụ trách — nếu nhắn tin chưa thấy phản hồi, vui lòng gọi điện trực tiếp)."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 5
  form.addMultipleChoiceItem()
    .setTitle("5. QUY ĐỊNH VỀ ĐIỂM DANH, HỌP ĐẦU CA & VỊ TRÍ LÀM VIỆC")
    .setHelpText(
      "1. Xác nhận lịch & Điểm danh hằng ngày: Nhân sự có tên trong danh sách ca trực bắt buộc vào Web AGARI HR (https://diemdanhnhansuhr.vercel.app/) để điểm danh đúng khung giờ quy định. Không điểm danh đồng nghĩa vắng/OFF ca đó.\n" +
      "2. Có mặt tại vị trí Check-in trước giờ vào ca 15–20 phút (riêng Ca Đêm có mặt chậm nhất 21:50).\n" +
      "3. Họp đầu ca định kỳ vào Thứ 5 lúc 21:30 hàng tuần (hoặc lịch họp đột xuất được Admin thông báo trước 24 giờ). Đây là quy định BẮT BUỘC có ký tên; OS vắng họp không phép bị TRỪ 70.000đ/LẦN.\n" +
      "4. Không tự ý trao đổi vị trí làm việc với nhau (Vi phạm: TRỪ 1 NGÀY CÔNG). Chỉ được đổi vị trí khi có sự đồng ý của Sup, Lead hoặc Admin."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 6
  form.addMultipleChoiceItem()
    .setTitle("6. QUY ĐỊNH VỀ GIỜ RA GIỮA CA & CUỐI CA")
    .setHelpText(
      "1. Ra giữa ca: Rời vị trí lúc 00:00 (hoặc theo sự phân công giờ nghỉ của kho SOC).\n" +
      "2. Ra cuối ca (Ca Đêm): Rời vị trí đúng 06:00.\n" +
      "3. Thời gian nghỉ giữa ca là 45 phút; yêu cầu quay lại vị trí sớm trước 5–10 phút.\n" +
      "4. Xếp hàng ngay ngắn khi ra/vào ca: đến trước xếp trước, đến sau xếp sau.\n" +
      "5. Chế tài xử phạt: Vi phạm vào trễ hoặc tự ý rời khỏi vị trí khi chưa có thông báo:\n" +
      "   • OS: TRỪ 280.000đ/LẦN.\n" +
      "   • BPO: TRỪ 300.000đ/LẦN.\n" +
      "   • Bị nhắc nhở/tái phạm: Cắt ca làm việc 1 tuần."
    )
    .setChoiceValues(["ĐÃ ĐỌC VÀ HIỂU"])
    .setRequired(true);

  // Điều 7 - Cam kết cuối
  form.addMultipleChoiceItem()
    .setTitle("7. XÁC NHẬN CAM KẾT THỰC HIỆN")
    .setHelpText(
      "1. Tôi cam kết thực hiện nghiêm túc tất cả các quy định nêu trên.\n" +
      "2. Mọi hành vi vi phạm đều chịu chế tài khấu trừ theo đúng quy định tại các mục trên.\n" +
      "3. Trường hợp bị ngưng hợp tác/OFF mã do vi phạm, cam kết không gây khó dễ, mất trật tự ảnh hưởng đến kho SPX và đội ngũ Admin; trường hợp cố tình gây rối, Công ty có quyền chuyển hồ sơ cam kết cho cơ quan chức năng xử lý theo pháp luật."
    )
    .setChoiceValues(["ĐÃ ĐỌC, HIỂU VÀ CAM KẾT THỰC HIỆN ĐÚNG QUY ĐỊNH CÔNG TY TNHH AGARI"])
    .setRequired(true);

  // Liên kết trực tiếp bảng kết quả về Spreadsheet tổng của hệ thống
  try {
    if (typeof CONFIG !== "undefined" && CONFIG.SPREADSHEET_ID) {
      form.setDestination(FormApp.DestinationType.SPREADSHEET, CONFIG.SPREADSHEET_ID);
    }
  } catch (destErr) {
    Logger.log("⚠️ Không thể tự gắn vào Spreadsheet tổng (có thể gắn thủ công trong tab Câu trả lời): " + destErr.message);
  }

  // Di chuyển file Form vào thư mục Google Drive chung nếu có
  try {
    if (typeof CONFIG !== "undefined" && CONFIG.GDRIVE_FOLDER_ID) {
      var formFile = DriveApp.getFileById(form.getId());
      var targetFolder = DriveApp.getFolderById(CONFIG.GDRIVE_FOLDER_ID);
      targetFolder.addFile(formFile);
    }
  } catch (driveErr) {
    Logger.log("ℹ️ Form đã được lưu tại Google Drive gốc của bạn.");
  }

  var publishedUrl = form.getPublishedUrl();
  var editUrl = form.getEditUrl();

  // Lưu link vào sheet CONFIG để tiện tra cứu lại
  try {
    var cfgSheet = getConfigSheet();
    cfgSheet.appendRow(["quy_che_form_url", publishedUrl]);
    cfgSheet.appendRow(["quy_che_form_edit_url", editUrl]);
  } catch (cfgErr) {}

  Logger.log("==================================================");
  Logger.log("✅ ĐÃ TẠO GOOGLE FORM QUY CHẾ MỚI THÀNH CÔNG!");
  Logger.log("🔗 LINK GỬI NHÂN VIÊN (viewform): " + publishedUrl);
  Logger.log("✏️ LINK CHỈNH SỬA (edit): " + editUrl);
  Logger.log("==================================================");

  return {
    publishedUrl: publishedUrl,
    editUrl: editUrl,
    formId: form.getId()
  };
}
