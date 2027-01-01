// ENTRY POINT ỨNG DỤNG AGARI HR (APP.JS - V78)
const App = {
  clockTimer: null,

  init() {
    this.startRealtimeClock();
    this.initServiceWorker();
    this.initTheme();
    this.bindGlobalEvents();
    this.initSecurityGuard();

    // Dọn dẹp query param email/password trên URL nếu người dùng submit form GET trước đó
    if (window.location.search && (window.location.search.includes('email=') || window.location.search.includes('password='))) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    // Khởi tạo an toàn từng module con với try/catch
    const safeInit = (name, fn) => {
      try {
        if (typeof fn === 'function') fn();
      } catch (err) {
        console.error(`[App] Lỗi khởi tạo ${name}:`, err);
      }
    };

    safeInit('FirebaseService', () => typeof FirebaseService !== 'undefined' && FirebaseService.init && FirebaseService.init());
    safeInit('EmployeeModule', () => typeof EmployeeModule !== 'undefined' && EmployeeModule.init && EmployeeModule.init());
    safeInit('AdminCore', () => typeof AdminCore !== 'undefined' && AdminCore.init && AdminCore.init());
    safeInit('AdminUI', () => typeof AdminUI !== 'undefined' && AdminUI.init && AdminUI.init());
    safeInit('AdminSalary', () => typeof AdminSalary !== 'undefined' && AdminSalary.init && AdminSalary.init());
    safeInit('AdminBooking', () => typeof AdminBooking !== 'undefined' && AdminBooking.init && AdminBooking.init());
    safeInit('AdminRequests', () => typeof AdminRequests !== 'undefined' && AdminRequests.init && AdminRequests.init());
    safeInit('AdminRegistration', () => typeof AdminRegistration !== 'undefined' && AdminRegistration.init && AdminRegistration.init());
    safeInit('AdminManager', () => typeof AdminManager !== 'undefined' && AdminManager.init && AdminManager.init());
    safeInit('RegApp', () => typeof RegApp !== 'undefined' && RegApp.init && RegApp.init());
    safeInit('AnnouncementsModule', () => typeof AnnouncementsModule !== 'undefined' && AnnouncementsModule.init && AnnouncementsModule.init());
    safeInit('AdminAnnouncements', () => typeof AdminAnnouncements !== 'undefined' && AdminAnnouncements.init && AdminAnnouncements.init());
    safeInit('AdminLeaveApproval', () => typeof AdminLeaveApproval !== 'undefined' && AdminLeaveApproval.init && AdminLeaveApproval.init());

    // Khởi tạo popup thông báo chào mừng & giới thiệu hệ thống mới
    this.initWelcomeNotice();
    this.updateXinOffLockUI();

    // Route state check
    this.checkSecretAdminEntry();

    // Tải dữ liệu ban đầu cho ca mặc định
    DataManager.loadRoster(CONFIG.SHIFTS[0].id);

    console.log(`[Agari HR] Ứng dụng đã khởi chạy thành công phiên bản ${CONFIG.VERSION}`);
  },

  /**
   * Switch view state
   */
  openAdminPortal() {
    this.closeModal('modalWelcomeNotice');
    document.getElementById('viewEmployeePortal')?.classList.add('hidden');
    document.getElementById('viewAdminPortal')?.classList.remove('hidden');
    if (window.AdminCore) {
      AdminCore.checkSession();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  },

  /**
   * Sync route parameter
   */
  checkSecretAdminEntry() {
    try {
      const params = new URLSearchParams(window.location.search);
      const hash = (window.location.hash || '').toLowerCase();
      if (params.get('portal') === 'qt-agari' || hash === '#qt-agari') {
        window.history.replaceState({}, document.title, window.location.pathname);
        this.openAdminPortal();
      }
    } catch (e) {}
  },

  /**
   * Đồng hồ thời gian thực hiển thị chuẩn múi giờ Asia/Ho_Chi_Minh
   */
  initSecurityGuard() {
    document.addEventListener('contextmenu', (e) => {
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag !== 'input' && tag !== 'textarea') {
        e.preventDefault();
      }
    });
    document.addEventListener('keydown', (e) => {
      const k = (e.key || '').toLowerCase();
      if (
        e.key === 'F12' ||
        (e.ctrlKey && e.shiftKey && (k === 'i' || k === 'j' || k === 'c')) ||
        (e.ctrlKey && k === 'u')
      ) {
        e.preventDefault();
        return false;
      }
    });
  },

  startRealtimeClock() {
    const updateTime = () => {
      const now = new Date();
      const timeStr = now.toLocaleTimeString('vi-VN', {
        timeZone: CONFIG.TIMEZONE,
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });

      const dateStr = now.toLocaleDateString('vi-VN', {
        timeZone: CONFIG.TIMEZONE,
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });

      const clockEl = document.getElementById('realtimeClockDisplay');
      const clockSmEl = document.getElementById('attClockSm');
      const dateEl = document.getElementById('realtimeDateDisplay');

      if (clockEl) clockEl.textContent = timeStr;
      if (clockSmEl) clockSmEl.textContent = timeStr;
      if (dateEl) dateEl.textContent = dateStr;
    };

    updateTime();
    this.clockTimer = setInterval(updateTime, 1000);
  },

  /**
   * Khởi tạo Service Worker quản lý offline cache (PWA)
   */
  initServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker
          .register('./sw.js')
          .then((reg) => {
            console.log('[PWA] Service Worker registered:', reg.scope);
          })
          .catch((err) => {
            console.warn('[PWA] Service Worker registration failed:', err);
          });
      });
    }
  },

  /**
   * Logic Theme tự động thay đổi theo tháng (Tháng 10: Autumn Gold, Tháng 11: Late Autumn)
   */
  initTheme() {
    const currentMonth = new Date().getMonth() + 1; // 10 hoặc 11
    const body = document.body;
    if (currentMonth === 10) {
      body.classList.add('theme-autumn-gold');
    } else if (currentMonth === 11) {
      body.classList.add('theme-late-autumn');
    }
  },

  /**
   * Khởi tạo thông báo popup chào mừng & giới thiệu tính năng mới
   * Hỗ trợ nút 'Đóng' và 'Không hiện lại hôm nay' (lưu theo ngày)
   */
  initWelcomeNotice() {
    const todayStr = Utils.formatDateISO(new Date());
    const storageKey = 'agari_welcome_dismissed_' + todayStr;
    const isDismissedToday = localStorage.getItem(storageKey) === 'true';

    const modal = document.getElementById('modalWelcomeNotice');
    if (!modal) return;

    // Tự động bật modal sau 600ms nếu chưa chọn 'Không hiện lại hôm nay'
    if (!isDismissedToday) {
      setTimeout(() => {
        const adminView = document.getElementById('viewAdminPortal');
        const isAdminOpen = adminView && !adminView.classList.contains('hidden');
        const hasOpenModal = document.querySelector('.custom-modal-backdrop.active');
        if (!hasOpenModal && !isAdminOpen) {
          this.openModal('modalWelcomeNotice');
        }
      }, 600);
    }

    // Nút 1: Đóng thông báo
    const btnClose = document.getElementById('btnCloseWelcomeNotice');
    if (btnClose) {
      btnClose.addEventListener('click', () => {
        this.closeModal('modalWelcomeNotice');
      });
    }

    // Nút 2: Không hiện lại trong hôm nay
    const btnDismissToday = document.getElementById('btnDismissWelcomeToday');
    if (btnDismissToday) {
      btnDismissToday.addEventListener('click', () => {
        try {
          localStorage.setItem(storageKey, 'true');
        } catch (e) {}
        this.closeModal('modalWelcomeNotice');
        if (typeof Utils !== 'undefined' && Utils.toast) {
          Utils.toast('Đã ghi nhớ: Không hiện lại thông báo trong hôm nay!', 'info');
        }
      });
    }
  },

  bindGlobalEvents() {
    // Nút mở các modal
    document.querySelectorAll('[data-open-modal]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const modalId = e.currentTarget.dataset.openModal;
        if (modalId === 'modalDangKyLich' && window.RegApp && typeof window.RegApp.fetchRemoteConfig === 'function') {
          window.RegApp.fetchRemoteConfig();
        }
        if (modalId === 'modalAnnouncements' && window.AnnouncementsModule && typeof window.AnnouncementsModule.render === 'function') {
          window.AnnouncementsModule.render();
        }
        this.openModal(modalId);
      });
    });

    // Nút đóng modal
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const modalId = e.currentTarget.dataset.closeModal;
        this.closeModal(modalId);
      });
    });

    // Bấm phím ESC để đóng modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const activeModals = document.querySelectorAll('.custom-modal-backdrop.active');
        activeModals.forEach((m) => m.classList.remove('active'));
      }
    });

    // Chuyển đổi giữa Chế độ Nhân viên và Admin Portal (Nút công khai đã bị ẩn hoàn toàn)
    const btnSwitchToEmployee = document.getElementById('btnSwitchToEmployee');

    if (btnSwitchToEmployee) {
      btnSwitchToEmployee.addEventListener('click', () => {
        document.getElementById('viewAdminPortal')?.classList.add('hidden');
        document.getElementById('viewEmployeePortal')?.classList.remove('hidden');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    // Brand interaction
    const brandLogoTrigger = document.getElementById('brandLogoTrigger');
    if (brandLogoTrigger) {
      let tapCount = 0;
      let tapTimer = null;
      brandLogoTrigger.addEventListener('click', () => {
        tapCount += 1;
        if (tapTimer) clearTimeout(tapTimer);
        if (tapCount >= 5) {
          tapCount = 0;
          this.openAdminPortal();
        } else {
          tapTimer = setTimeout(() => { tapCount = 0; }, 2500);
        }
      });
    }

    // Keyboard shortcut
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.shiftKey && (e.key === 'L' || e.key === 'l')) {
        e.preventDefault();
        this.openAdminPortal();
      }
    });

    // Hash listener
    window.addEventListener('hashchange', () => this.checkSecretAdminEntry());
  },

  isXinOffLockedToday() {
    const lockCfg = (typeof CONFIG !== 'undefined' && CONFIG.XIN_OFF_LOCK) ? CONFIG.XIN_OFF_LOCK : null;
    if (!lockCfg || !lockCfg.from || !lockCfg.to) return false;
    const todayVN = Utils.formatDateISO();
    return todayVN >= lockCfg.from && todayVN <= lockCfg.to;
  },

  updateXinOffLockUI() {
    const lockCfg = (typeof CONFIG !== 'undefined' && CONFIG.XIN_OFF_LOCK) ? CONFIG.XIN_OFF_LOCK : null;
    const todayVN = Utils.formatDateISO();
    const isLockedNow = this.isXinOffLockedToday();
    const isPastLock = !lockCfg || !lockCfg.to || todayVN > lockCfg.to;
    const btn = document.getElementById('btnOpenXinOff');
    const badge = document.getElementById('badgeXinOffLock');
    const sub = document.getElementById('subXinOffLock');
    const banner = document.getElementById('xinOffLockBanner');
    if (isLockedNow) {
      if (badge) badge.classList.remove('hidden');
      if (btn) btn.classList.add('opacity-75', 'bg-red-50/40', 'border-red-200');
      if (sub) sub.textContent = 'Tạm khóa đến hết 04/01';
    } else if (isPastLock) {
      if (badge) badge.classList.add('hidden');
      if (banner) banner.classList.add('hidden');
      if (sub) sub.textContent = 'Báo nghỉ trước ca trực';
    } else {
      if (badge) badge.classList.remove('hidden');
    }
  },

  openModal(modalId) {
    if (modalId === 'modalXinOff' && this.isXinOffLockedToday()) {
      if (typeof Utils !== 'undefined' && Utils.showAlert) {
        Utils.showAlert(
          'Tạm Khóa Chức Năng Xin Off',
          'Hệ thống đã tạm khóa chức năng Xin Nghỉ / Off từ ngày <strong>01/01/2027</strong> đến hết ngày <strong>04/01/2027</strong>. Cổng sẽ tự động mở lại từ ngày 05/01/2027. Trường hợp khẩn cấp vui lòng liên hệ trực tiếp Quản lý kho!',
          'warning'
        );
      }
      return;
    }
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';

      if (modalId === 'modalXinOff') {
        const form = document.getElementById('formXinOff');
        if (form) {
          if (form.offDate && !form.offDate.value && typeof Utils !== 'undefined') {
            form.offDate.value = Utils.formatDateISO();
          }
          if (form.targetShift && typeof DataManager !== 'undefined' && DataManager.state?.currentShift) {
            form.targetShift.value = DataManager.state.currentShift;
          }
        }
      } else if (modalId === 'modalXinLenCa') {
        const form = document.getElementById('formXinLenCa');
        if (form) {
          if (form.targetDate && !form.targetDate.value && typeof Utils !== 'undefined') {
            form.targetDate.value = Utils.formatDateISO();
          }
        }
      }
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  }
};

// Khởi chạy khi DOM sẵn sàng
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});

if (typeof window !== 'undefined') {
  window.App = App;
}
