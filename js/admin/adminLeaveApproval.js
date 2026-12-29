// MODULE DUYỆT ĐƠN XIN NGHỈ / XIN LÊN CA & TỰ ĐỘNG LỌC VI PHẠM (ADMIN LEAVE APPROVAL)
const AdminLeaveApproval = {
  items: [],
  filteredItems: [],
  isLoading: false,

  init() {
    this.bindEvents();
  },

  bindEvents() {
    const btnRefresh = document.getElementById('btnRefreshLeaveApproval');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => this.loadData());
    }

    const btnAutoReject = document.getElementById('btnAutoRejectInvalidLeaves');
    if (btnAutoReject) {
      btnAutoReject.addEventListener('click', () => this.handleBatchAutoReject());
    }

    ['leaveSearchInput', 'leaveFilterDate', 'leaveFilterShift', 'leaveFilterType', 'leaveFilterStatus'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        const evt = el.tagName === 'INPUT' && el.type === 'text' ? 'input' : 'change';
        el.addEventListener(evt, () => this.applyFilters());
      }
    });
  },

  normalizeDateToISO(rawVal) {
    if (!rawVal) return '';
    const s = String(rawVal).trim();
    // 1. DD/MM/YYYY hoặc DD-MM-YYYY
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
    }
    // 2. YYYY-MM-DD
    const ymd = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (ymd) {
      return `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
    }
    // 3. ISO timestamp (chuyển sang múi giờ Việt Nam Asia/Ho_Chi_Minh)
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return Utils.formatDateISO(parsed);
    }
    return '';
  },

  async loadData() {
    if (this.isLoading) return;
    this.isLoading = true;

    const tbody = document.getElementById('adminLeaveApprovalTableBody');
    if (tbody) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-8 text-center text-slate-400">
            <div class="inline-block animate-spin rounded-full h-7 w-7 border-b-2 border-agari-red mb-2"></div>
            <div>Đang tải danh sách đơn Xin Nghỉ / Xin Lên Ca từ Google Sheets...</div>
          </td>
        </tr>
      `;
    }

    try {
      const res = await DataManager.callApi('load_requests', {});
      const list = (res && res.success && Array.isArray(res.data))
        ? res.data
        : (Array.isArray(res) ? res : []);

      this.items = list.map((item) => {
        const normType = String(item.type || 'XIN OFF').toUpperCase().replace(/_/g, ' ').trim();
        const isLenCa = normType.includes('LEN') || normType.includes('LÊN');
        const typeLabel = isLenCa ? 'XIN LÊN CA' : 'XIN OFF';
        const isoDate = this.normalizeDateToISO(item.isoDate || item.date);
        const displayDate = item.date || (isoDate ? isoDate.split('-').reverse().join('/') : '');
        let rowIndex = item.rowIndex;
        if (!rowIndex && item.id) {
          const rm = String(item.id).match(/REQ_(\d+)/);
          if (rm) rowIndex = parseInt(rm[1], 10) + 1;
        }
        const normalized = {
          ...item,
          isoDate,
          date: displayDate,
          rowIndex,
          typeLabel
        };
        const policy = this.evaluateItemPolicy(normalized);
        return {
          ...normalized,
          policy
        };
      });

      this.updateKpis();
      this.applyFilters();
    } catch (err) {
      console.error('[AdminLeaveApproval] loadData error:', err);
      if (tbody) {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" class="p-8 text-center text-red-400">
              Không thể tải danh sách đơn: ${Utils.escapeHtml(err.message || 'Lỗi kết nối')}
            </td>
          </tr>
        `;
      }
    } finally {
      this.isLoading = false;
    }
  },

  /**
   * Đánh giá nhanh mức độ hợp lệ của từng đơn theo Nội quy AGARI HR để hiển thị gợi ý cho Admin
   */
  evaluateItemPolicy(item) {
    if (item.typeLabel === 'XIN LÊN CA') {
      return { valid: true, label: 'Đơn lên ca hợp lệ', violations: [] };
    }

    const violations = [];
    const todayVN = Utils.formatDateISO();
    const isoDate = item.isoDate || '';
    const reason = String(item.reason || '').trim();
    const reasonLower = reason.toLowerCase();
    const hasEvidence = !!(item.evidenceUrl && String(item.evidenceUrl).trim());

    // 1. Kiểm tra ngày & thời hạn gửi đơn đột xuất (so sánh thời điểm gửi ts nếu có)
    if (isoDate && isoDate < todayVN && item.status === 'pending') {
      violations.push('Ngày xin nghỉ đã qua');
    }

    // Kiểm tra đơn nghỉ đột xuất (gửi cùng ngày với ngày xin nghỉ)
    const tsStr = String(item.ts || '');
    const tsMatch = tsStr.match(/(\d{1,2}):(\d{2})(?::\d{2})?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    let submittedSameDay = false;
    let submittedMinutes = null;
    if (tsMatch) {
      const subIso = `${tsMatch[5]}-${tsMatch[4].padStart(2, '0')}-${tsMatch[3].padStart(2, '0')}`;
      submittedSameDay = (isoDate && subIso === isoDate);
      submittedMinutes = parseInt(tsMatch[1], 10) * 60 + parseInt(tsMatch[2], 10);
    } else if (isoDate === todayVN) {
      submittedSameDay = true;
    }

    if (submittedSameDay) {
      const shiftStr = String(item.shiftId || '');
      let deadlineMin = 12 * 60;
      let deadlineLabel = '12:00';
      if (shiftStr.startsWith('22:00')) {
        deadlineMin = 16 * 60;
        deadlineLabel = '16:00';
      }
      if (submittedMinutes !== null && submittedMinutes > deadlineMin) {
        violations.push(`Gửi trễ sau ${deadlineLabel} (vi phạm mốc 6 tiếng)`);
      }
      if (!hasEvidence) {
        violations.push('Thiếu ảnh chứng từ nghỉ đột xuất');
      }
    }

    const vagueList = [
      'bận', 'ban', 'mệt', 'met', 'ngủ quên', 'ngu quen', 'việc riêng', 'viec rieng',
      'bận việc', 'ban viec', 'bận việc riêng', 'ban viec rieng', 'không thích', 'khong thich',
      'kẹt xe', 'ket xe', 'lười', 'luoi', 'nghỉ', 'nghi', 'off', 'xin off', 'xin nghỉ', 'xin nghi'
    ];
    if (reason.length < 6) {
      violations.push('Lý do quá ngắn / không rõ ràng');
    } else if (vagueList.includes(reasonLower) && !hasEvidence) {
      violations.push('Lý do chung chung không có chứng từ');
    }

    return {
      valid: violations.length === 0,
      label: violations.length === 0 ? 'Đạt quy định' : violations.join(' • '),
      violations
    };
  },

  updateKpis() {
    const total = this.items.length;
    const pending = this.items.filter((i) => i.status === 'pending').length;
    const approved = this.items.filter((i) => i.status === 'approved').length;
    const rejected = this.items.filter((i) => i.status === 'rejected' || i.status === 'auto_rejected').length;

    const setEl = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val;
    };
    setEl('statLeaveTotal', total);
    setEl('statLeavePending', pending);
    setEl('statLeaveApproved', approved);
    setEl('statLeaveRejected', rejected);

    const badge = document.getElementById('badgePendingLeaveCount');
    if (badge) {
      if (pending > 0) {
        badge.textContent = pending > 99 ? '99+' : pending;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
  },

  applyFilters() {
    const q = (document.getElementById('leaveSearchInput')?.value || '').trim().toLowerCase();
    const dateVal = document.getElementById('leaveFilterDate')?.value || '';
    const shiftVal = document.getElementById('leaveFilterShift')?.value || 'all';
    const typeVal = document.getElementById('leaveFilterType')?.value || 'all';
    const statusVal = document.getElementById('leaveFilterStatus')?.value || 'all';

    this.filteredItems = this.items.filter((item) => {
      if (dateVal && item.isoDate !== dateVal) return false;
      if (shiftVal !== 'all' && String(item.shiftId || '').trim() !== shiftVal) return false;
      if (typeVal !== 'all' && item.typeLabel !== typeVal) return false;
      if (statusVal !== 'all' && item.status !== statusVal) return false;
      if (q) {
        const hay = `${item.empId} ${item.empName} ${item.phone} ${item.reason} ${item.note} ${item.decisionReason}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    this.renderTable();
  },

  renderTable() {
    const tbody = document.getElementById('adminLeaveApprovalTableBody');
    if (!tbody) return;

    if (!this.filteredItems.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="p-8 text-center text-slate-400">
            Không có đơn Xin Nghỉ / Xin Lên Ca nào khớp với bộ lọc hiện tại.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = this.filteredItems.map((item, idx) => {
      const isOff = item.typeLabel === 'XIN OFF';
      const typeBadge = isOff
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-500/15 text-red-300 border border-red-500/40">XIN OFF</span>'
        : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40">XIN LÊN CA</span>';

      let statusBadge = '<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40 whitespace-nowrap">⏳ Chờ Duyệt</span>';
      if (item.status === 'approved') {
        statusBadge = '<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 whitespace-nowrap">✅ Đã Duyệt</span>';
      } else if (item.status === 'auto_rejected') {
        statusBadge = '<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/50 whitespace-nowrap">🤖 Tự Động Từ Chối</span>';
      } else if (item.status === 'rejected') {
        statusBadge = '<span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-red-500/15 text-red-300 border border-red-500/40 whitespace-nowrap">❌ Đã Từ Chối</span>';
      }

      const policyBadge = item.policy.valid
        ? '<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-950/60 text-emerald-300 border border-emerald-700/50 text-[10px] font-semibold">✓ Đạt quy định</span>'
        : `<div class="inline-flex flex-col gap-0.5 px-2 py-1 rounded-lg bg-rose-950/70 text-rose-300 border border-rose-700/60 text-[10px] font-semibold max-w-[210px]">
             <span>🚫 Vi phạm nội quy:</span>
             <span class="font-normal text-rose-200/90">${Utils.escapeHtml(item.policy.label)}</span>
           </div>`;

      const evidenceHtml = item.evidenceUrl
        ? `<a href="${Utils.escapeHtml(item.evidenceUrl)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-cyan-950/70 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/50 text-[10px] font-bold transition">🖼️ Xem chứng từ</a>`
        : (isOff ? '<span class="inline-block mt-1 text-[10px] text-slate-500 italic">Không đính kèm ảnh</span>' : '');

      const decisionNoteHtml = item.decisionReason
        ? `<div class="text-[10px] text-slate-400 mt-1 max-w-[200px] leading-snug">${Utils.escapeHtml(item.decisionReason)}</div>`
        : '';

      return `
        <tr class="hover:bg-slate-800/40 transition">
          <td class="p-3 text-center text-slate-500 font-mono">${idx + 1}</td>
          <td class="p-3">
            <div class="font-bold text-white">${Utils.escapeHtml(item.empName || 'Nhân sự')}</div>
            <div class="text-[11px] font-mono text-agari-yellow font-bold">${Utils.escapeHtml(item.empId)} ${item.phone ? `<span class="text-slate-400 font-normal">• ${Utils.escapeHtml(String(item.phone))}</span>` : ''}</div>
            <div class="text-[10px] text-slate-500 font-mono mt-0.5">🕒 ${Utils.escapeHtml(item.ts || '')}</div>
          </td>
          <td class="p-3 space-y-1">
            <div>${typeBadge}</div>
            <div class="font-mono text-slate-200 font-bold text-[11px]">📅 ${Utils.escapeHtml(item.date || '')}</div>
            <div class="font-mono text-slate-400 text-[10px]">⏰ ${Utils.escapeHtml(item.shiftId || 'Chưa rõ ca')}</div>
          </td>
          <td class="p-3 max-w-[230px]">
            <div class="text-slate-200 leading-snug break-words">${Utils.escapeHtml(item.reason || item.note || '—')}</div>
            ${item.note && item.reason && item.note !== item.reason ? `<div class="text-[10px] text-slate-400 mt-0.5">Ghi chú: ${Utils.escapeHtml(item.note)}</div>` : ''}
            <div>${evidenceHtml}</div>
          </td>
          <td class="p-3">${policyBadge}</td>
          <td class="p-3 text-center">
            <div>${statusBadge}</div>
            ${decisionNoteHtml}
          </td>
          <td class="p-3 text-center whitespace-nowrap">
            <div class="flex items-center justify-center gap-1.5">
              ${item.status !== 'approved' ? `
                <button onclick="AdminLeaveApproval.handleDecision(${item.rowIndex}, 'approved')" class="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition shadow-sm" title="Duyệt & đồng bộ vào ca trực">
                  ✅ Duyệt
                </button>
              ` : ''}
              ${item.status !== 'rejected' && item.status !== 'auto_rejected' ? `
                <button onclick="AdminLeaveApproval.handleDecision(${item.rowIndex}, 'rejected')" class="px-2.5 py-1.5 rounded-lg bg-red-600/90 hover:bg-red-500 text-white text-[11px] font-bold transition shadow-sm" title="Từ chối đơn này">
                  ❌ Từ Chối
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async handleDecision(rowIndex, decision) {
    const item = this.items.find((x) => x.rowIndex === rowIndex);
    if (!item) return;

    let decisionReason = '';
    if (decision === 'rejected') {
      const defaultReason = item.policy && !item.policy.valid
        ? item.policy.label
        : 'Không đúng quy định xin nghỉ / thiếu chứng từ hợp lệ';
      const { value: reasonInput, isConfirmed } = await Swal.fire({
        title: `Từ chối đơn của ${item.empName}?`,
        input: 'text',
        inputLabel: 'Nhập lý do từ chối (lưu vào Google Sheet để đối chiếu)',
        inputValue: defaultReason,
        showCancelButton: true,
        confirmButtonText: 'Xác nhận Từ Chối',
        cancelButtonText: 'Hủy',
        confirmButtonColor: '#D90012'
      });
      if (!isConfirmed) return;
      decisionReason = (reasonInput || defaultReason).trim();
    } else {
      const confirm = await Utils.confirm(
        'Xác nhận DUYỆT đơn?',
        `Duyệt đơn <strong>${item.typeLabel}</strong> cho <strong>${Utils.escapeHtml(item.empName)} (${item.empId})</strong> ngày <strong>${item.date}</strong> ca <strong>${item.shiftId || 'hiện tại'}</strong> và tự động đồng bộ vào danh sách ca trực?`
      );
      if (!confirm.isConfirmed) return;
    }

    let adminEmail = 'Admin';
    try {
      const info = JSON.parse(localStorage.getItem(CONFIG.STORAGE_KEYS.ADMIN_INFO) || '{}');
      if (info.email) adminEmail = info.email;
    } catch (e) {}

    Utils.showLoading(decision === 'approved' ? 'Đang duyệt đơn & đồng bộ ca trực...' : 'Đang cập nhật từ chối đơn...');
    try {
      const res = await DataManager.callApi('update_request_status', {
        rowIndex,
        decision,
        decisionReason,
        adminEmail
      });
      Utils.hideLoading();

      if (res && res.success) {
        Utils.toast(res.message || 'Đã cập nhật trạng thái đơn!', 'success');
        await this.loadData();
      } else {
        Utils.showAlert('Không thể cập nhật', (res && (res.error || res.message)) || 'Lỗi không xác định.', 'error');
      }
    } catch (err) {
      Utils.hideLoading();
      Utils.showAlert('Lỗi kết nối', err.message, 'error');
    }
  },

  async handleBatchAutoReject() {
    const confirm = await Utils.confirm(
      'Quét & Tự Từ Chối Đơn Vi Phạm?',
      'Hệ thống sẽ tự động kiểm tra toàn bộ các đơn <strong>Xin OFF đang Chờ Duyệt</strong> và chuyển sang trạng thái <strong>TỰ ĐỘNG TỪ CHỐI</strong> đối với các đơn quá hạn 6 tiếng, thiếu chứng từ đột xuất hoặc lý do không hợp lệ.'
    );
    if (!confirm.isConfirmed) return;

    Utils.showLoading('Đang quét và tự động từ chối các đơn vi phạm...');
    try {
      const res = await DataManager.callApi('batch_auto_reject_requests', {});
      Utils.hideLoading();

      if (res && res.success) {
        Utils.showAlert('Hoàn tất quét tự động', res.message || `Đã tự động từ chối ${res.rejectedCount || 0} đơn vi phạm.`, 'success');
        await this.loadData();
      } else {
        Utils.showAlert('Lỗi', (res && (res.error || res.message)) || 'Không thể thực hiện quét tự động.', 'error');
      }
    } catch (err) {
      Utils.hideLoading();
      Utils.showAlert('Lỗi kết nối', err.message, 'error');
    }
  }
};

if (typeof window !== 'undefined') {
  window.AdminLeaveApproval = AdminLeaveApproval;
}
