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
    const navTabsWrapper = document.getElementById('adminNavTabsWrapper');
    const btnSettings = document.getElementById('btnOpenSettingsModal');
    const btnLogout = document.getElementById('btnAdminLogout');

    if (isLoggedIn) {
      if (loginView) loginView.classList.add('hidden');
      if (dashboardView) dashboardView.classList.remove('hidden');
      if (adminBadge) adminBadge.classList.remove('hidden');
      if (navTabsWrapper) navTabsWrapper.classList.remove('hidden');
      if (btnSettings) btnSettings.classList.remove('hidden');
      if (btnLogout) btnLogout.classList.remove('hidden');
      
      // Load dữ liệu mặc định cho tab đang active
      this.switchTab(this.activeTab);
    } else {
      if (loginView) loginView.classList.remove('hidden');
      if (dashboardView) dashboardView.classList.add('hidden');
      if (adminBadge) adminBadge.classList.add('hidden');
      if (navTabsWrapper) navTabsWrapper.classList.add('hidden');
      if (btnSettings) btnSettings.classList.add('hidden');
      if (btnLogout) btnLogout.classList.add('hidden');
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

    // Nút quên mật khẩu (Firebase Auth Password Reset)
    const btnForgot = document.getElementById('btnAdminForgotPassword');
    if (btnForgot) {
      btnForgot.addEventListener('click', () => this.handleForgotPassword());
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

    Utils.showLoading('Đang xác thực tài khoản qua Firebase Auth...');

    try {
      // Bước 1: Xác thực Email & Mật khẩu trực tiếp bằng Firebase Authentication
      if (typeof FirebaseService === 'undefined' || typeof FirebaseService.signInAdmin !== 'function') {
        throw new Error('Dịch vụ Firebase Authentication chưa sẵn sàng. Vui lòng tải lại trang.');
      }

      const fbAuthResult = await FirebaseService.signInAdmin(email, password);

      // Bước 2: Đổi Firebase ID Token lấy phiên làm việc bảo mật trên Google Apps Script
      const res = await DataManager.callApi('admin_login', {
        email: fbAuthResult.email,
        firebaseIdToken: fbAuthResult.idToken
      });

      Utils.hideLoading();

      const realToken = (res && res.success === true) ? (res.adminToken || res.token) : null;
      if (realToken && typeof realToken === 'string' && !realToken.startsWith('agr_token_') && realToken.length >= 24) {
        // Lưu token chuẩn xác vào localStorage (Nguyên tắc 3)
        localStorage.setItem(CONFIG.STORAGE_KEYS.ADMIN_TOKEN, realToken);
        localStorage.setItem('agr_admin_session_time', Date.now().toString());
        localStorage.setItem(CONFIG.STORAGE_KEYS.ADMIN_INFO, JSON.stringify({
          email: fbAuthResult.email,
          uid: fbAuthResult.uid,
          provider: 'firebase'
        }));

        // Xóa trắng ô mật khẩu sau khi đăng nhập thành công
        if (form.password) form.password.value = '';

        Utils.toast('Đăng nhập Quản trị viên thành công (Firebase Auth)!', 'success');
        this.setAdminLoggedIn(true);
      } else {
        await FirebaseService.signOutAdmin();
        if (form.password) form.password.value = '';
        Utils.showAlert('Xác thực máy chủ thất bại', (res && (res.error || res.message)) || 'Tài khoản chưa được cấp quyền truy cập hệ thống.', 'error');
      }
    } catch (err) {
      Utils.hideLoading();
      if (form.password) form.password.value = '';

      let msg = err.message || 'Đăng nhập thất bại.';
      if (err && err.code) {
        switch (err.code) {
          case 'auth/invalid-email':
            msg = 'Định dạng Email không hợp lệ.';
            break;
          case 'auth/user-disabled':
            msg = 'Tài khoản quản trị này đã bị vô hiệu hóa trên Firebase.';
            break;
          case 'auth/user-not-found':
          case 'auth/wrong-password':
          case 'auth/invalid-credential':
          case 'auth/invalid-login-credentials':
            msg = 'Email hoặc mật khẩu không chính xác.';
            break;
          case 'auth/too-many-requests':
            msg = 'Nhập sai quá nhiều lần. Vui lòng thử lại sau vài phút hoặc dùng "Quên mật khẩu?".';
            break;
          case 'auth/operation-not-allowed':
            msg = 'Chưa bật đăng nhập Email/Password trong Firebase Console (Authentication → Sign-in method).';
            break;
          case 'auth/network-request-failed':
            msg = 'Lỗi kết nối mạng khi liên hệ Firebase. Vui lòng kiểm tra Internet.';
            break;
        }
      }
      Utils.showAlert('Đăng nhập thất bại', msg, 'error');
    }
  },

  async handleForgotPassword() {
    const form = document.getElementById('formAdminLogin');
    const emailInput = form?.email?.value?.trim() || '';
    const { value: email } = await Swal.fire({
      title: 'Đặt lại mật khẩu Admin',
      input: 'email',
      inputLabel: 'Nhập Email tài khoản quản trị Firebase của bạn',
      inputValue: emailInput,
      inputPlaceholder: 'admin@example.com',
      showCancelButton: true,
      confirmButtonText: 'Gửi link đặt lại',
      cancelButtonText: 'Hủy',
      confirmButtonColor: '#D90012'
    });

    if (!email) return;

    Utils.showLoading('Đang gửi email đặt lại mật khẩu...');
    try {
      await FirebaseService.sendAdminPasswordReset(email.trim());
      Utils.hideLoading();
      Utils.showAlert(
        'Đã gửi email đặt lại mật khẩu',
        `Nếu email ${email} tồn tại trên Firebase Auth, link đổi mật khẩu đã được gửi vào hộp thư (kiểm tra cả mục Spam).`,
        'success'
      );
    } catch (err) {
      Utils.hideLoading();
      Utils.showAlert('Không thể gửi email', err.message || 'Vui lòng kiểm tra lại email.', 'error');
    }
  },

  logout(showNotice = true) {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_TOKEN);
    localStorage.removeItem('agr_admin_session_time');
    localStorage.removeItem(CONFIG.STORAGE_KEYS.ADMIN_INFO);
    if (typeof FirebaseService !== 'undefined' && typeof FirebaseService.signOutAdmin === 'function') {
      FirebaseService.signOutAdmin();
    }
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
    } else if (tabId === 'tabLeaveApproval') {
      window.AdminLeaveApproval?.loadData();
    }
  }
};

if (typeof window !== 'undefined') {
  window.AdminCore = AdminCore;
}
