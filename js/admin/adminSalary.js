// MODULE BẢNG LƯƠNG QUẢN TRỊ VIÊN (TAB 4: ADMIN SALARY PORTAL - V77/V78)
const AdminSalary = {
  allSalaries: [],
  filteredSalaries: [],
  selectedMonth: '2026-10',
  searchQuery: '',

  init() {
    this.bindEvents();
    this.initMonthFilter();
  },

  initMonthFilter() {
    const monthInput = document.getElementById('adminSalaryMonthFilter');
    if (monthInput) {
      // Mặc định tháng hiện tại
      const now = new Date();
      const monthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      monthInput.value = monthStr;
      this.selectedMonth = monthStr;

      monthInput.addEventListener('change', (e) => {
        this.selectedMonth = e.target.value;
        this.applyFilters();
      });
    }
  },

  bindEvents() {
    // Ô tìm kiếm nhanh CCCD / Họ Tên / Khu vực
    const searchInput = document.getElementById('adminSalarySearch');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.applyFilters();
      });
    }

    // Nút Xuất Excel có BOM UTF-8
    const btnExport = document.getElementById('btnExportSalaryExcel');
    if (btnExport) {
      btnExport.addEventListener('click', () => this.exportSalaryExcel());
    }

    // Nút tải lại dữ liệu
    const btnRefresh = document.getElementById('btnRefreshSalary');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => this.loadSalaryData(true));
    }
  },

  /**
   * Tính số giờ làm việc từ Check In -> Check Out (hỗ trợ ca qua đêm như 22:00:00 -> 06:00:00)
   */
  calcHoursFromCheckInOut(checkIn, checkOut) {
    if (!checkIn || !checkOut) return 0;
    const parseMins = (t) => {
      const m = String(t).trim().match(/^(\d{1,2}):(\d{2})/);
      if (!m) return null;
      return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    };
    const inM = parseMins(checkIn);
    const outM = parseMins(checkOut);
    if (inM === null || outM === null) return 0;
    let diff = outM - inM;
    if (diff <= 0) diff += 24 * 60;
    return Math.round((diff / 60) * 10) / 10;
  },

  /**
   * Chuẩn hóa từng dòng từ sheet BangLuong (hỗ trợ chuẩn 12 cột mới & tương thích ngược cột cũ)
   * Cột mới: CCCD, Mã CTV, Họ Và Tên, Bộ phận, Khu vực, Địa điểm, Chi phí, Ngày chấm công, Thứ, Check In, Check Out, Tổng chi phí theo ngày
   */
  normalizeSalaryRow(raw) {
    const r = raw || {};
    const cccd = String(r['CCCD'] || r.cccd || '').trim();
    const empId = String(r['Mã CTV'] || r['Mã CTV \n(nếu có)'] || r['Mã NV'] || r.empId || '').trim();
    const name = String(r['Họ Và Tên'] || r['Họ và Tên'] || r['Họ Tên'] || r.name || '').trim();
    const department = String(r['Bộ phận'] || r.department || '').trim();
    const region = String(r['Khu vực'] || r.region || '').trim();
    const location = String(r['Địa điểm'] || r.location || '').trim();
    const areaDisplay = [department, region, location].filter(Boolean).join(' • ') || r.area || 'SW SOC';
    const costType = String(r['Chi phí'] || r.costType || 'Tiền lương').trim();
    const date = String(r['Ngày chấm công'] || r['Ngày'] || r.date || r.workDate || '').trim();
    const weekday = String(r['Thứ'] || r.weekday || '').trim();
    const checkIn = String(r['Check In'] || r['Giờ check-in'] || r.timeIn || '').trim();
    const checkOut = String(r['Check Out'] || r['Giờ check-out'] || r.timeOut || '').trim();
    const timeInOut = (checkIn || checkOut)
      ? `${checkIn.slice(0, 5)}${checkOut ? ' - ' + checkOut.slice(0, 5) : ''}`
      : (r.timeInOut || '-');

    const rawHrs = r['Tổng giờ'] || r['Số giờ'] || r.totalHours || r.hours;
    const totalHours = (rawHrs !== undefined && rawHrs !== '' && !isNaN(parseFloat(rawHrs)))
      ? parseFloat(rawHrs)
      : this.calcHoursFromCheckInOut(checkIn, checkOut);

    // Tự động nhận diện Ca Đêm từ Check In (21h-04h) hoặc cột Night Shift cũ
    let shiftType = r.shiftType || '';
    if (!shiftType) {
      const inHourMatch = checkIn.match(/^(\d{1,2}):/);
      const inHour = inHourMatch ? parseInt(inHourMatch[1], 10) : -1;
      if ((inHour >= 21 || (inHour >= 0 && inHour <= 4)) || (r['Night Shift'] && r['Night Shift'] !== '-' && parseFloat(r['Night Shift']) > 0)) {
        shiftType = 'Đêm';
      } else {
        shiftType = 'Ngày';
      }
    }

    const rawSal = r['Tổng chi phí theo ngày'] ?? r['Lương theo ngày công'] ?? r['Thành tiền'] ?? r['Lương'] ?? r.salary ?? r.daySalary ?? 0;
    const cleanSal = String(rawSal).replace(/\./g, '').replace(/,/g, '').replace(/[^\d-]/g, '');
    const salary = parseFloat(cleanSal) || 0;

    return {
      ...r,
      cccd,
      empId,
      name,
      department,
      region,
      location,
      area: areaDisplay,
      costType,
      date,
      weekday,
      checkIn,
      checkOut,
      timeInOut,
      totalHours,
      shiftType,
      salary,
      daySalary: salary
    };
  },

  async loadSalaryData(forceRefresh = false) {
    const tbody = document.getElementById('adminSalaryTableBody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="p-8 text-center text-slate-400">
            <div class="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-agari-red mb-2"></div>
            <div>Đang tải dữ liệu bảng lương từ Google Sheets (BangLuong)...</div>
          </td>
        </tr>
      `;
    }

    try {
      const res = await DataManager.callApi('get_salary_list', {
        month: this.selectedMonth
      });

      const rawList = (res && res.success)
        ? (Array.isArray(res.salaries) ? res.salaries : (Array.isArray(res.data) ? res.data : null))
        : null;

      if (rawList) {
        this.allSalaries = rawList.map((row) => this.normalizeSalaryRow(row));
        DataManager.saveCachedSalaries(this.allSalaries);
      } else {
        this.allSalaries = this.generateSampleSalaries().map((row) => this.normalizeSalaryRow(row));
        DataManager.saveCachedSalaries(this.allSalaries);
      }

      this.applyFilters();
    } catch (err) {
      console.warn('Lỗi tải bảng lương:', err);
      this.allSalaries = this.generateSampleSalaries().map((row) => this.normalizeSalaryRow(row));
      this.applyFilters();
    }
  },

  applyFilters() {
    let list = this.allSalaries;

    // Lọc theo tháng (YYYY-MM)
    if (this.selectedMonth) {
      list = list.filter((item) => {
        const dateStr = item.date || item.workDate || '';
        return dateStr.includes(this.selectedMonth) || dateStr.includes(this.selectedMonth.split('-').reverse().join('/'));
      });
    }

    // Lọc theo tìm kiếm
    if (this.searchQuery) {
      list = list.filter((item) => {
        const name = (item.name || '').toLowerCase();
        const cccd = (item.cccd || '').toLowerCase();
        const empId = (item.empId || '').toLowerCase();
        const area = (item.area || item.location || '').toLowerCase();
        return name.includes(this.searchQuery) || cccd.includes(this.searchQuery) || empId.includes(this.searchQuery) || area.includes(this.searchQuery);
      });
    }

    this.filteredSalaries = list;
    this.updateSummaryCards();
    this.renderSalaryTable();
  },

  updateSummaryCards() {
    let totalShifts = this.filteredSalaries.length;
    let totalSalary = 0;
    let totalHours = 0;

    this.filteredSalaries.forEach((s) => {
      totalSalary += Number(s.salary || s.daySalary || 0);
      totalHours += Number(s.totalHours || s.hours || 0);
    });

    const elTotalShifts = document.getElementById('adminSalaryTotalShifts');
    const elTotalAmount = document.getElementById('adminSalaryTotalAmount');
    const elTotalHours = document.getElementById('adminSalaryTotalHours');

    if (elTotalShifts) elTotalShifts.textContent = `${totalShifts} ca`;
    if (elTotalAmount) elTotalAmount.textContent = Utils.formatCurrency(totalSalary);
    if (elTotalHours) elTotalHours.textContent = `${totalHours.toFixed(1)} h`;
  },

  renderSalaryTable() {
    const tbody = document.getElementById('adminSalaryTableBody');
    if (!tbody) return;

    if (this.filteredSalaries.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" class="p-8 text-center text-slate-400">
            Không có dữ liệu bảng lương trong kỳ hoặc bộ lọc đã chọn.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = this.filteredSalaries.map((item, index) => {
      const isNight = item.shiftType === 'Đêm' || (item.checkIn || '').startsWith('22:');
      const dateDisplay = item.weekday ? `${item.date} (${item.weekday})` : (item.date || '-');
      return `
        <tr class="hover:bg-slate-800/50 transition border-b border-slate-800/80 text-sm">
          <td class="p-3 text-center text-slate-400 font-mono">${index + 1}</td>
          <td class="p-3 font-medium text-slate-300 whitespace-nowrap">${dateDisplay}</td>
          <td class="p-3">
            <div class="font-mono text-agari-yellow font-bold text-xs">${item.empId || '-'}</div>
            <div class="font-mono text-slate-400 text-[11px]">${item.cccd || '-'}</div>
          </td>
          <td class="p-3 font-bold text-white whitespace-nowrap">${item.name || '-'}</td>
          <td class="p-3 text-slate-300 text-xs whitespace-nowrap">${item.area || 'WH • Vĩnh Long • SW SOC'}</td>
          <td class="p-3 text-center font-mono text-slate-300 text-xs whitespace-nowrap">${item.timeInOut || '-'}</td>
          <td class="p-3 text-center font-mono text-slate-200 font-bold">${item.totalHours || 0}h</td>
          <td class="p-3 text-center">
            <span class="px-2 py-0.5 text-xs rounded font-medium ${isNight ? 'bg-indigo-900/60 text-indigo-300 border border-indigo-700/50' : 'bg-amber-900/40 text-amber-300 border border-amber-700/50'}">
              ${isNight ? 'Ca Đêm' : 'Ca Ngày'}
            </span>
          </td>
          <td class="p-3 text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
            ${Utils.formatCurrency(item.salary || item.daySalary || 0)}
          </td>
        </tr>
      `;
    }).join('');
  },

  /**
   * Xuất file CSV / Excel có Unicode BOM (\uFEFF) khớp chuẩn 12 cột mới
   */
  exportSalaryExcel() {
    if (!this.filteredSalaries.length) {
      Utils.toast('Không có dữ liệu để xuất file Excel', 'warning');
      return;
    }

    const exportRows = this.filteredSalaries.map((s) => ({
      'CCCD': `="${s.cccd || ''}"`,
      'Mã CTV': s.empId || '',
      'Họ Và Tên': s.name || '',
      'Bộ phận': s.department || 'WH',
      'Khu vực': s.region || '',
      'Địa điểm': s.location || '',
      'Chi phí': s.costType || 'Tiền lương',
      'Ngày chấm công': s.date || '',
      'Thứ': s.weekday || '',
      'Check In': s.checkIn || '',
      'Check Out': s.checkOut || '',
      'Tổng chi phí theo ngày': s.salary || 0
    }));

    const filename = `Bang_Luong_Agari_HR_${this.selectedMonth || 'ALL'}.csv`;
    Utils.exportToCsv(filename, exportRows);
    Utils.toast(`Đã xuất thành công: ${filename}`, 'success');
  },

  generateSampleSalaries() {
    return [
      { id: 1, date: '2026-10-12', cccd: '089201004123', empId: 'OPS10291', name: 'Nguyễn Văn An', area: 'Kho Cần Thơ', totalHours: 8, shiftType: 'Ngày', salary: 320000 },
      { id: 2, date: '2026-10-12', cccd: '079302008899', empId: 'OPS10452', name: 'Trần Thị Mai', area: 'Kho Cần Thơ', totalHours: 8, shiftType: 'Đêm', salary: 380000 },
      { id: 3, date: '2026-10-13', cccd: '092200001234', empId: 'OPS10788', name: 'Lê Hoàng Nam', area: 'Kho Thốt Nốt', totalHours: 4, shiftType: 'Ngày', salary: 160000 },
      { id: 4, date: '2026-10-13', cccd: '083204005678', empId: 'OPS10901', name: 'Phạm Đức Trọng', area: 'Kho Thốt Nốt', totalHours: 8, shiftType: 'Đêm', salary: 380000 },
      { id: 5, date: '2026-10-14', cccd: '094301009988', empId: 'OPS11023', name: 'Võ Minh Thắng', area: 'Kho Cần Thơ', totalHours: 8, shiftType: 'Ngày', salary: 320000 }
    ];
  }
};

if (typeof window !== 'undefined') {
  window.AdminSalary = AdminSalary;
}
