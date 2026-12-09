// ĐIỀU HƯỚNG TAB ADMIN & QUẢN LÝ PHIÊN ĐĂNG NHẬP (ADMIN CORE)
const AdminCore = {
  activeTab: 'tabPositions',

  init() {
    this.checkSession();
    this.bindEvents();
  },

  /**
   * Kiểm tra phiên đăng nhập Admin (Nguyên tắc 3: agr_admin_token)
   */
  checkSession() {
    const token = localStorage.getItem(CONFIG.STORAGE_KEYS.ADMIN_TOKEN);
    const sessionTime = localStorage.getItem('agr_admin_session_time');

    // Chặn tuyệt đối các token giả/cũ (agr_token_*, admin_bypass_token)
    if (!token || typeof token !== 'string' || token.startsWith('agr_token_') || token === 'admin_bypass_token' || token.length < 24) {
      this.logout(false);
      return false;
    }

    if (sessionTime) {
      const elapsed = Date.now() - parseInt(sessionTime, 10);
      if (elapsed < CONFIG.ADMIN_TOKEN_TTL_MS) {
        // Còn hạn phiên 60 phút
        this.setAdminLoggedIn(true);
        return true;
      }
    }
    // Hết hạn hoặc chưa đăng nhập
    this.logout(false);
    return false;
  },

  setAdminLoggedIn(isLoggedIn) {
    const loginView = document.getElementById('adminLoginView');
    const dashboardView = document.getElementById('adminDashboardView');
    const adminBadge = document.getElementById('adminHeaderStatus');

    if (isLoggedIn) {
      if (loginView) loginView.classList.add('hidden');
      if (dashboardView) dashboardView.classList.remove('hidden');
      if (adminBadge) adminBadge.classList.remove('hidden');
      
      // Load dữ liệu mặc định cho tab đang active
      this.switchTab(this.activeTab);
    } else {
      if (loginView) loginView.classList.remove('hidden');
      if (dashboardView) dashboardView.classList.add('hidden');
      if (adminBadge) adminBadge.classList.add('hidden');
    }
  },

  bindEvents() {
    // Form đăng nhập Admin
    const formLogin = document.getElementById('formAdminLogin');
    if (formLogin) {
      formLogin.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Nút đăng xuất
    const btnLogout = document.getElementById('btnAdminLogout');
    if (btnLogout) {
      btnLogout.addEventListener('click', () => this.logout(true));
    }

    // Các Tab điều hướng: [ Vị Trí Làm Việc ] [ Lịch Làm Việc ] [ Booking ] [ Bảng Lương ]
    const tabButtons = document.querySelectorAll('.admin-nav-tab');
    tabButtons.forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const targetTab = e.currentTarget.dataset.tab;
        this.switchTab(targetTab);
      });
    });
  },

  async handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    const email = form.email.value.trim();
    const password = form.password.value;

    if (!email || !password) {
      Utils.toast('Vui lòng nhập Email và Mật khẩu', 'warning');
      return;
    }

    Utils.showLoading('Đang xác thực thông tin quản trị viên...');

    try {
      const res = await DataManager.callApi('admin_login', {
        email: email,
        password: password
      });

      Utils.hideLoading();

      // BẮT BUỘC xác thực trực tiếp từ Google Apps Script Server (không có fallback phía client)
      const realToken = (res && res.success === true) ? (res.adminToken || res.token) : null;
      if (realToken && typeof realToken === 'string' && !realToken.startsWith('agr_token_') && realToken.length >= 24) {
        // Lưu token chuẩn xác vào localStorage (Nguyên tắc 3)
        localStorage.setItem(CONFIG.STORAGE_KEYS.ADMIN_TOKEN, realToken);
        localStorage.setItem('agr_admin_session_time', Date.now().toString());
        localStorage.setItem(CONFIG.STORAGE_KEYS.ADMIN_INFO, JSON.stringify({ email }));

        // Xóa trắng ô mật khẩu sau khi đăng nhập thành công
        if (form.password) form.password.value = '';

        Utils.toast('Đăng nhập Quản trị viên thành công!', 'success');
        this.setAdminLoggedIn(true);
      } else {
        if (form.password) form.password.value = '';
        Utils.showAlert('Đăng nhập thất bại', (res && res.message) || 'Email hoặc mật khẩu không chính xác.', 'error');
      }
    } catch (err) {
      Utils.hideLoading();
      Utils.showAlert('Lỗi', err.message, 'error');
    }
  },

  logout(showNotice = true) {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_TOKEN);
    localStorage.removeItem('agr_admin_session_time');
    localStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_INFO);
    this.setAdminLoggedIn(false);
    if (showNotice) {
      Utils.toast('Đã đăng xuất khỏi tài khoản Quản trị viên', 'info');
    }
  },

  /**
   * Chuyển tab trong Bảng Điều Khiển Quản Trị
   */
  switchTab(tabId) {
    this.activeTab = tabId;

    // Cập nhật giao diện nút tab
    const tabButtons = document.querySelectorAll('.admin-nav-tab');
    tabButtons.forEach((btn) => {
      if (btn.dataset.tab === tabId) {
        btn.classList.add('bg-agari-red', 'text-white', 'shadow-md');
        btn.classList.remove('text-slate-400', 'hover:bg-slate-800');
      } else {
        btn.classList.remove('bg-agari-red', 'text-white', 'shadow-md');
        btn.classList.add('text-slate-400', 'hover:bg-slate-800');
      }
    });

    // Ẩn tất cả nội dung tab
    const tabPanes = document.querySelectorAll('.admin-tab-pane');
    tabPanes.forEach((pane) => pane.classList.add('hidden'));

    // Hiển thị tab được chọn
    const activePane = document.getElementById(tabId);
    if (activePane) {
      activePane.classList.remove('hidden');
    }

    // Trigger load dữ liệu cho từng tab
    if (tabId === 'tabPositions') {
      window.AdminUI?.loadShiftData();
    } else if (tabId === 'tabRegistration') {
      window.AdminRegistration?.loadRegistrations();
    } else if (tabId === 'tabBooking') {
      window.AdminBooking?.loadBookingData();
    } else if (tabId === 'tabSalary') {
      window.AdminSalary?.loadSalaryData();
    } else if (tabId === 'tabAnnouncements') {
      window.AdminAnnouncements?.loadData();
    }
  }
};

if (typeof window !== 'undefined') {
  window.AdminCore = AdminCore;
}
