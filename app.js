// ========== DATA MANAGEMENT ==========
let transactions = JSON.parse(localStorage.getItem('transactions')) || [];
let users = JSON.parse(localStorage.getItem('users')) || [];
let customCategories = JSON.parse(localStorage.getItem('customCategories')) || {};
let userThemes = JSON.parse(localStorage.getItem('userThemes')) || {};
let userBudgets = JSON.parse(localStorage.getItem('userBudgets')) || {};
let currentUser = localStorage.getItem('currentUser') || null;
let currentPage = 'overview';
let currentStatsPeriod = 'daily';
let statsChart = null;
let loginAttempts = {};

function hashPassword(password) {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
        const char = password.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return 'h_' + Math.abs(hash).toString(36);
}

// ========== THEMES ==========
const availableThemes = {
    'cyan-purple':    { name: 'Cyan & Purple',    primary: '#00d4ff', secondary: '#7c3aed', gradient: 'linear-gradient(135deg,#00d4ff 0%,#7c3aed 100%)' },
    'blue-indigo':    { name: 'Blue & Indigo',    primary: '#3b82f6', secondary: '#6366f1', gradient: 'linear-gradient(135deg,#3b82f6 0%,#6366f1 100%)' },
    'green-teal':     { name: 'Green & Teal',     primary: '#10b981', secondary: '#14b8a6', gradient: 'linear-gradient(135deg,#10b981 0%,#14b8a6 100%)' },
    'pink-rose':      { name: 'Pink & Rose',      primary: '#ec4899', secondary: '#f43f5e', gradient: 'linear-gradient(135deg,#ec4899 0%,#f43f5e 100%)' },
    'orange-red':     { name: 'Orange & Red',     primary: '#f97316', secondary: '#ef4444', gradient: 'linear-gradient(135deg,#f97316 0%,#ef4444 100%)' },
    'yellow-amber':   { name: 'Yellow & Amber',   primary: '#eab308', secondary: '#f59e0b', gradient: 'linear-gradient(135deg,#eab308 0%,#f59e0b 100%)' },
    'violet-fuchsia': { name: 'Violet & Fuchsia', primary: '#8b5cf6', secondary: '#d946ef', gradient: 'linear-gradient(135deg,#8b5cf6 0%,#d946ef 100%)' },
    'emerald-lime':   { name: 'Emerald & Lime',   primary: '#059669', secondary: '#84cc16', gradient: 'linear-gradient(135deg,#059669 0%,#84cc16 100%)' },
    'sky-blue':       { name: 'Sky Blue',         primary: '#0ea5e9', secondary: '#06b6d4', gradient: 'linear-gradient(135deg,#0ea5e9 0%,#06b6d4 100%)' },
    'gold-dark':      { name: 'Gold & Dark',      primary: '#fbbf24', secondary: '#92400e', gradient: 'linear-gradient(135deg,#fbbf24 0%,#92400e 100%)' },
};

function getUserTheme() { return userThemes[currentUser] || 'cyan-purple'; }

function applyTheme(themeId) {
    const theme = availableThemes[themeId];
    if (!theme) return;

    // Accent colors
    document.documentElement.style.setProperty('--accent-primary', theme.primary);
    document.documentElement.style.setProperty('--accent-secondary', theme.secondary);
    document.documentElement.style.setProperty('--gradient-accent', theme.gradient);

    // Glow shadow
    const rgb = hexToRgb(theme.primary);
    document.documentElement.style.setProperty('--shadow-glow', `0 0 20px rgba(${rgb.r},${rgb.g},${rgb.b},0.3)`);

    // Background tints derived from primary color — dark base stays, only hue shifts
    const r2 = Math.round(rgb.r * 0.06);
    const g2 = Math.round(rgb.g * 0.06);
    const b2 = Math.round(rgb.b * 0.06);
    const bgBase  = `rgb(${8  + r2}, ${10 + g2}, ${30 + b2})`;
    const bgDeep  = `rgb(${12 + r2}, ${18 + g2}, ${48 + b2})`;
    const bgMid   = `rgb(${20 + r2}, ${28 + g2}, ${64 + b2})`;
    document.documentElement.style.setProperty('--bg-base',  bgBase);
    document.documentElement.style.setProperty('--bg-deep',  bgDeep);
    document.documentElement.style.setProperty('--bg-mid',   bgMid);

    // Border tint
    document.documentElement.style.setProperty('--border-accent', `rgba(${rgb.r},${rgb.g},${rgb.b},0.15)`);

    // Update nav dot
    const dot = document.getElementById('themeNavDot');
    if (dot) dot.style.background = theme.gradient;
}

function hexToRgb(hex) {
    const r = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return r ? { r: parseInt(r[1],16), g: parseInt(r[2],16), b: parseInt(r[3],16) } : { r:0, g:212, b:255 };
}

window.changeTheme = function(themeId) {
    userThemes[currentUser] = themeId;
    localStorage.setItem('userThemes', JSON.stringify(userThemes));
    applyTheme(themeId);
    renderThemePickerGrid();
    showNotification('Rang o\'zgartirildi!', 'success');
};

window.openThemePicker = function(e) {
    if (e) e.preventDefault();
    renderThemePickerGrid();
    document.getElementById('themePickerOverlay').classList.add('active');
};

window.closeThemePicker = function(e) {
    if (e && e.target !== document.getElementById('themePickerOverlay')) return;
    document.getElementById('themePickerOverlay').classList.remove('active');
};

function renderThemePickerGrid() {
    const grid = document.getElementById('themePickerGrid');
    if (!grid) return;
    const current = getUserTheme();
    grid.innerHTML = Object.entries(availableThemes).map(([id, t]) => `
        <div class="theme-picker-item ${current === id ? 'selected' : ''}" onclick="changeTheme('${id}')">
            <div class="theme-picker-swatch" style="background:${t.gradient}"></div>
            <span class="theme-picker-name">${t.name}</span>
            ${current === id ? '<i class="fas fa-check theme-picker-check"></i>' : ''}
        </div>
    `).join('');
}

// ========== STATS HELPERS ==========
function getPreviousStats() {
    const all = JSON.parse(localStorage.getItem('previousStats')) || {};
    return all[currentUser] || { income:0, expense:0, balance:0, todayExpense:0 };
}
function savePreviousStats(stats) {
    const all = JSON.parse(localStorage.getItem('previousStats')) || {};
    all[currentUser] = stats;
    localStorage.setItem('previousStats', JSON.stringify(all));
}
let previousStats = getPreviousStats();

// ========== CATEGORIES ==========
const defaultCategoryIcons = {
    'oziq-ovqat':'🍔','transport':'🚗','kommunal':'💡','kiyim':'👕',
    'salomatlik':'💊','oyin-kulgi':'🎮','talim':'📚','boshqa':'📦'
};
function getAllCategories() {
    const custom = customCategories[currentUser] || [];
    const all = { ...defaultCategoryIcons };
    custom.forEach(c => { all[c.id] = c.icon; });
    return all;
}
let categoryIcons = getAllCategories();
function getUserTransactions() { return transactions.filter(t => t.user === currentUser); }

// ========== PAGE NAVIGATION ==========
window.showLanding = function() {
    ['loginPage','dashboard','registerSuccessPage'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    const lp = document.getElementById('landingPage');
    if (lp) lp.classList.add('active');
};
window.showLogin = function() {
    ['landingPage','dashboard','registerSuccessPage'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    const lp = document.getElementById('loginPage');
    if (lp) lp.classList.add('active');
};
window.showDashboard = function() {
    ['landingPage','loginPage','registerSuccessPage'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.remove('active');
    });
    document.getElementById('dashboard').classList.add('active');
    categoryIcons = getAllCategories();
    applyTheme(getUserTheme());
    const user = users.find(u => u.name === currentUser);
    if (user && !user.hasLoggedInBefore) {
        const ws = document.getElementById('welcomeScreen');
        const wImg = document.getElementById('welcomeProfileImg');
        const wMsg = document.getElementById('welcomeMessage');
        if (ws && wImg && wMsg) {
            wImg.src = user.profileImage;
            wMsg.textContent = `Xush kelibsiz, ${user.name}!`;
            ws.classList.add('active');
            user.hasLoggedInBefore = true;
            localStorage.setItem('users', JSON.stringify(users));
            setTimeout(() => ws.classList.remove('active'), 3000);
        }
    } else if (user) {
        showReturningUserMessage(user);
    }
    updateAllStats();
    updateCurrentDate();
    updateCategorySelects();
    checkBudgetAlerts();
};

function showReturningUserMessage(user) {
    const n = document.createElement('div');
    n.className = 'toast-notification';
    n.innerHTML = `
        <img src="${user.profileImage}" class="toast-avatar" alt="">
        <div><strong>Qaytganingiz uchun rahmat!</strong><p>${user.name}</p></div>
    `;
    document.body.appendChild(n);
    setTimeout(() => { n.classList.add('hide'); setTimeout(() => n.remove(), 400); }, 3500);
}

window.logout = function() {
    showConfirmDialog('Tizimdan chiqmoqchimisiz?', () => {
        currentUser = null;
        localStorage.removeItem('currentUser');
        showLanding();
    });
};

window.navigateTo = function(page) {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    const navItem = document.querySelector(`.nav-item[data-page="${page}"]`);
    if (navItem) navItem.classList.add('active');
    document.querySelectorAll('.page-content').forEach(c => c.classList.remove('active'));
    const pageEl = document.getElementById(`${page}Page`);
    if (pageEl) pageEl.classList.add('active');
    const titles = {
        overview:'Asosiy Panel', transactions:'Tranzaksiyalar', budget:'Byudjet Rejasi',
        statistics:'Statistika', categories:'Kategoriyalar', users:'Foydalanuvchilar', profile:'Profil'
    };
    const subs = {
        overview:'Moliyaviy holatni kuzating', transactions:'Barcha kirim-chiqimlar',
        budget:'Oylik byudjetni boshqaring', statistics:'Tahlil va grafiklar',
        categories:'Xarajat toifalari', users:'Tizim foydalanuvchilari', profile:'Shaxsiy ma\'lumotlar'
    };
    document.getElementById('pageTitle').textContent = titles[page] || '';
    const sub = document.getElementById('pageSubtitle');
    if (sub) sub.textContent = subs[page] || '';
    currentPage = page;
    if (page === 'transactions') loadAllTransactions();
    if (page === 'statistics') loadStatistics();
    if (page === 'categories') loadCategories();
    if (page === 'users') loadUsersPage();
    if (page === 'budget') loadBudgetPage();
    if (page === 'profile') loadProfilePage();
};

window.deleteTransaction = function(id) {
    showConfirmDialog('Bu tranzaksiyani o\'chirmoqchimisiz?', () => {
        transactions = transactions.filter(t => t.id !== id);
        saveToLocalStorage();
        updateAllStats();
        checkBudgetAlerts();
        showNotification('Tranzaksiya o\'chirildi', 'info');
    });
};

window.switchUser = function(userName) {
    if (userName === currentUser) return;
    showConfirmDialog(`${userName} akkauntiga o'tmoqchimisiz?`, () => {
        currentUser = userName;
        localStorage.setItem('currentUser', userName);
        previousStats = getPreviousStats();
        categoryIcons = getAllCategories();
        applyTheme(getUserTheme());
        updateAllStats();
        updateCurrentDate();
        updateCategorySelects();
        checkBudgetAlerts();
        showNotification(`${userName} akkauntiga o'tdingiz`, 'success');
    });
};

// ========== AUTH ==========
function initLoginForm() {
    const lf = document.getElementById('loginForm');
    if (lf) lf.addEventListener('submit', e => { e.preventDefault(); handleLogin(); });
    const rf = document.getElementById('registerForm');
    if (rf) rf.addEventListener('submit', e => { e.preventDefault(); handleRegistration(); });
    
    // Initialize auth background animations
    initAuthBackground();
}

function initAuthBackground() {
    // Floating finance icons
    const iconsContainer = document.getElementById('abIcons');
    if (iconsContainer) {
        const icons = ['💰','💵','💳','📊','📈','📉','💎','🏦','💸','🪙','💴','💶','💷','🤑','💹'];
        for (let i = 0; i < 15; i++) {
            const icon = document.createElement('div');
            icon.className = 'ab-icon';
            icon.textContent = icons[Math.floor(Math.random() * icons.length)];
            icon.style.cssText = `
                left:${Math.random() * 100}%;
                top:${Math.random() * 100}%;
                font-size:${20 + Math.random() * 30}px;
                animation-duration:${15 + Math.random() * 20}s;
                animation-delay:${-Math.random() * 20}s;
                opacity:${0.15 + Math.random() * 0.25};
            `;
            iconsContainer.appendChild(icon);
        }
    }

    // Coin rain
    const coinsContainer = document.getElementById('abCoins');
    if (coinsContainer) {
        for (let i = 0; i < 20; i++) {
            const coin = document.createElement('div');
            coin.className = 'ab-coin';
            coin.textContent = ['💰','🪙','💵'][Math.floor(Math.random() * 3)];
            coin.style.cssText = `
                left:${Math.random() * 100}%;
                font-size:${16 + Math.random() * 20}px;
                animation-duration:${8 + Math.random() * 8}s;
                animation-delay:${-Math.random() * 8}s;
            `;
            coinsContainer.appendChild(coin);
        }
    }
}

window.checkPasswordStrength = function(pass) {
    const bars = [1,2,3,4].map(n => document.getElementById(`sbar${n}`));
    const label = document.getElementById('strengthLabel');
    if (!bars[0] || !label) return;
    
    let strength = 0;
    if (pass.length >= 6) strength++;
    if (pass.length >= 10) strength++;
    if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) strength++;
    if (/[0-9]/.test(pass) && /[^A-Za-z0-9]/.test(pass)) strength++;
    
    const levels = ['Zaif','O\'rtacha','Yaxshi','Kuchli'];
    const colors = ['#ef4444','#f59e0b','#10b981','#00d4ff'];
    
    bars.forEach((bar, i) => {
        if (i < strength) {
            bar.classList.add('active');
            bar.style.background = colors[strength - 1];
        } else {
            bar.classList.remove('active');
        }
    });
    
    label.textContent = strength > 0 ? levels[strength - 1] : 'Parol kuchi';
    label.style.color = strength > 0 ? colors[strength - 1] : 'var(--text-muted)';
};window.showRegisterForm = function() {
    const loginSlide = document.getElementById('loginFormSlide');
    const registerSlide = document.getElementById('registerFormSlide');
    if (!loginSlide || !registerSlide) return;
    loginSlide.classList.add('slide-out-left');
    setTimeout(() => {
        loginSlide.classList.remove('active', 'slide-out-left');
        registerSlide.classList.add('active', 'slide-in-right');
        setTimeout(() => registerSlide.classList.remove('slide-in-right'), 500);
    }, 300);
};

window.showLoginForm = function() {
    const loginSlide = document.getElementById('loginFormSlide');
    const registerSlide = document.getElementById('registerFormSlide');
    if (!loginSlide || !registerSlide) return;
    registerSlide.classList.add('slide-out-right');
    setTimeout(() => {
        registerSlide.classList.remove('active', 'slide-out-right');
        loginSlide.classList.add('active', 'slide-in-left');
        setTimeout(() => loginSlide.classList.remove('slide-in-left'), 500);
    }, 300);
};

// Keep old switchAuthTab for compatibility
window.switchAuthTab = function(tab) {
    if (tab === 'register') showRegisterForm();
    else showLoginForm();
};

function handleLogin() {
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    clearError('loginEmailError'); clearError('loginPasswordError');
    let valid = true;
    if (!email || !isValidEmail(email)) { showError('loginEmailError', 'To\'g\'ri email kiriting'); valid = false; }
    if (!password) { showError('loginPasswordError', 'Parol kiriting'); valid = false; }
    if (!valid) return;

    // Rate limiting
    const key = email.toLowerCase();
    loginAttempts[key] = loginAttempts[key] || { count: 0, time: 0 };
    if (loginAttempts[key].count >= 5 && Date.now() - loginAttempts[key].time < 60000) {
        showError('loginPasswordError', 'Juda ko\'p urinish. 1 daqiqa kuting.');
        return;
    }

    const user = users.find(u => u.email === email);
    if (!user) { showError('loginEmailError', 'Bu email bilan foydalanuvchi topilmadi'); return; }
    if (user.password !== hashPassword(password)) {
        loginAttempts[key].count++;
        loginAttempts[key].time = Date.now();
        showError('loginPasswordError', 'Parol noto\'g\'ri');
        return;
    }
    loginAttempts[key] = { count: 0, time: 0 };
    currentUser = user.name;
    localStorage.setItem('currentUser', currentUser);
    user.lastLogin = new Date().toISOString();
    localStorage.setItem('users', JSON.stringify(users));
    showDashboard();
    showNotification('Muvaffaqiyatli kirdingiz!', 'success');
}

function handleRegistration() {
    const name = document.getElementById('registerName').value.trim();
    const email = document.getElementById('registerEmail').value.trim();
    const phone = document.getElementById('registerPhone').value.trim();
    const password = document.getElementById('registerPassword').value;
    const confirm = document.getElementById('registerConfirmPassword').value;
    ['registerNameError','registerEmailError','registerPhoneError','registerPasswordError','registerConfirmPasswordError'].forEach(clearError);
    let valid = true;
    if (!name || name.length < 3) { showError('registerNameError', 'Ism kamida 3 ta harf bo\'lishi kerak'); valid = false; }
    if (!email || !isValidEmail(email)) { showError('registerEmailError', 'To\'g\'ri email kiriting'); valid = false; }
    else if (users.find(u => u.email === email)) { showError('registerEmailError', 'Bu email allaqachon ro\'yxatdan o\'tgan'); valid = false; }
    if (!phone || !isValidPhone(phone)) { showError('registerPhoneError', 'To\'g\'ri telefon kiriting'); valid = false; }
    if (!password || password.length < 6) { showError('registerPasswordError', 'Parol kamida 6 ta belgi'); valid = false; }
    if (!confirm) { showError('registerConfirmPasswordError', 'Parolni tasdiqlang'); valid = false; }
    else if (password !== confirm) { showError('registerConfirmPasswordError', 'Parollar mos kelmadi'); valid = false; }
    if (!valid) return;

    // Terms agreement check
    const terms = document.getElementById('agreeTerms');
    if (terms && !terms.checked) {
        showNotification('Foydalanish shartlariga rozilik bering', 'error');
        return;
    }

    const imgInput = document.getElementById('registerProfileImage');
    const profileImage = (imgInput && imgInput._base64) ? imgInput._base64
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=0F969C&color=fff&size=80&bold=true`;

    const newUser = {
        id: Date.now(), name, email, phone,
        password: hashPassword(password),
        profileImage,
        joinedDate: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
        hasLoggedInBefore: false
    };
    users.push(newUser);
    localStorage.setItem('users', JSON.stringify(users));
    showRegisterSuccess(name, newUser);
}

function showRegisterSuccess(name, newUser) {
    document.getElementById('loginPage').classList.remove('active');
    const sp = document.getElementById('registerSuccessPage');
    sp.classList.add('active');
    document.getElementById('successUserName').textContent = `Salom, ${name}!`;

    // Launch confetti particles
    launchSuccessParticles();

    setTimeout(() => {
        sp.classList.remove('active');
        currentUser = newUser.name;
        localStorage.setItem('currentUser', currentUser);
        showDashboard();
    }, 4000);
}

function launchSuccessParticles() {
    const container = document.getElementById('successParticles');
    if (!container) return;
    container.innerHTML = '';
    const colors = ['#00d4ff','#10b981','#7c3aed','#f59e0b','#ec4899','#ffffff','#84cc16'];
    const shapes = ['circle','square','triangle'];
    for (let i = 0; i < 60; i++) {
        const p = document.createElement('div');
        p.className = 'success-particle';
        const color = colors[Math.floor(Math.random() * colors.length)];
        const tx = (Math.random() - 0.5) * window.innerWidth * 1.4;
        const ty = (Math.random() - 0.7) * window.innerHeight * 1.2;
        const rot = (Math.random() - 0.5) * 720;
        const dur = (0.8 + Math.random() * 1.6).toFixed(2) + 's';
        const delay = (Math.random() * 0.6).toFixed(2) + 's';
        const size = 6 + Math.floor(Math.random() * 10);
        p.style.cssText = `
            left:${40 + Math.random() * 20}%;
            top:${40 + Math.random() * 20}%;
            width:${size}px;height:${size}px;
            background:${color};
            border-radius:${Math.random() > .5 ? '50%' : Math.random() > .5 ? '2px' : '0'};
            --tx:${tx}px;--ty:${ty}px;--rot:${rot}deg;
            --dur:${dur};--delay:${delay};
            box-shadow:0 0 6px ${color};
        `;
        container.appendChild(p);
    }
}

function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function isValidPhone(p) { return /^[+]?[\d\s\-()]{7,15}$/.test(p); }
function showError(id, msg) { const el = document.getElementById(id); if (el) { el.textContent = msg; el.classList.add('show'); el.style.display = 'block'; } }
function clearError(id) { const el = document.getElementById(id); if (el) { el.textContent = ''; el.classList.remove('show'); el.style.display = 'none'; } }

window.togglePassword = function(inputId, btn) {
    const input = document.getElementById(inputId);
    const icon = btn.querySelector ? btn.querySelector('i') : btn;
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    if (icon) {
        icon.classList.toggle('fa-eye', !isPass);
        icon.classList.toggle('fa-eye-slash', isPass);
    }
};

window.previewProfileImage = function(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    if (file.size > 2 * 1024 * 1024) { showNotification('Rasm 2MB dan kichik bo\'lishi kerak', 'error'); return; }
    const reader = new FileReader();
    reader.onload = e => {
        input._base64 = e.target.result;
        // Support both old and new preview elements
        const preview = document.getElementById('profileUploadPreview');
        if (preview) {
            preview.innerHTML = `<img src="${e.target.result}" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        }
    };
    reader.readAsDataURL(file);
};

// ========== DASHBOARD NAV ==========
function initDashboardNav() {
    document.querySelectorAll('.nav-item[data-page]').forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            const page = item.dataset.page;
            if (page === 'logout') return;
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            document.querySelectorAll('.page-content').forEach(c => c.classList.remove('active'));
            const pageEl = document.getElementById(`${page}Page`);
            if (pageEl) pageEl.classList.add('active');
            const titles = {
                overview:'Asosiy Panel', transactions:'Tranzaksiyalar', budget:'Byudjet Rejasi',
                statistics:'Statistika', categories:'Kategoriyalar', users:'Foydalanuvchilar', profile:'Profil'
            };
            const subs = {
                overview:'Moliyaviy holatni kuzating', transactions:'Barcha kirim-chiqimlar',
                budget:'Oylik byudjetni boshqaring', statistics:'Tahlil va grafiklar',
                categories:'Xarajat toifalari', users:'Tizim foydalanuvchilari', profile:'Shaxsiy ma\'lumotlar'
            };
            document.getElementById('pageTitle').textContent = titles[page] || '';
            const sub = document.getElementById('pageSubtitle');
            if (sub) sub.textContent = subs[page] || '';
            currentPage = page;
            if (page === 'transactions') loadAllTransactions();
            if (page === 'statistics') loadStatistics();
            if (page === 'categories') loadCategories();
            if (page === 'users') loadUsersPage();
            if (page === 'budget') loadBudgetPage();
            if (page === 'profile') loadProfilePage();
        });
    });
}

// ========== TRANSACTIONS ==========
function initQuickAddForm() {
    const form = document.getElementById('quickAddForm');
    if (!form) return;
    form.addEventListener('submit', e => {
        e.preventDefault();
        const amount = parseFloat(document.getElementById('amount').value);
        if (!amount || amount <= 0) { showNotification('Summa 0 dan katta bo\'lishi kerak', 'error'); return; }
        const t = {
            id: Date.now(),
            user: currentUser,
            category: document.getElementById('category').value,
            description: document.getElementById('description').value.trim(),
            amount,
            type: document.getElementById('type').value,
            date: new Date().toISOString(),
            dateString: new Date().toLocaleDateString('uz-UZ')
        };
        transactions.push(t);
        saveToLocalStorage();
        updateAllStats();
        checkBudgetAlerts();
        e.target.reset();
        showNotification('Tranzaksiya qo\'shildi!', 'success');
    });
}

function saveToLocalStorage() { localStorage.setItem('transactions', JSON.stringify(transactions)); }

function calculateStats() {
    const ut = getUserTransactions();
    const income = ut.filter(t => t.type === 'income').reduce((s,t) => s + t.amount, 0);
    const expense = ut.filter(t => t.type === 'expense').reduce((s,t) => s + t.amount, 0);
    const balance = income - expense;
    const today = new Date().toLocaleDateString('uz-UZ');
    const todayExpense = ut.filter(t => t.type === 'expense' && t.dateString === today).reduce((s,t) => s + t.amount, 0);
    return { income, expense, balance, todayExpense };
}

function updateAllStats() {
    const stats = calculateStats();
    previousStats = getPreviousStats();
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = formatMoney(val); };
    set('totalIncome', stats.income);
    set('totalExpense', stats.expense);
    set('balance', stats.balance);
    set('todayExpense', stats.todayExpense);
    updateTrends(stats);
    savePreviousStats(stats);
    loadRecentTransactions();
    if (currentPage === 'transactions') loadAllTransactions();
    if (currentPage === 'statistics') loadStatistics();
    if (currentPage === 'categories') loadCategories();
    if (currentPage === 'users') loadUsersPage();
    if (currentPage === 'budget') loadBudgetPage();
}

function updateTrends(s) {
    [['incomeTrend', previousStats.income, s.income],
     ['expenseTrend', previousStats.expense, s.expense],
     ['balanceTrend', previousStats.balance, s.balance],
     ['todayTrend', previousStats.todayExpense, s.todayExpense]
    ].forEach(([id, old, cur]) => {
        const el = document.getElementById(id);
        if (!el) return;
        const parent = el.closest('.stat-trend');
        if (!parent) return;
        const trend = old === 0 ? { percent: 0, dir: 'neutral' } : {
            percent: Math.abs(((cur - old) / old) * 100).toFixed(1),
            dir: cur > old ? 'positive' : cur < old ? 'negative' : 'neutral'
        };
        parent.className = `stat-trend ${trend.dir}`;
        const icon = parent.querySelector('.trend-icon');
        if (icon) icon.className = `fas trend-icon fa-${trend.dir === 'positive' ? 'arrow-up' : trend.dir === 'negative' ? 'arrow-down' : 'minus'}`;
        el.textContent = `${trend.percent}%`;
    });
}

function loadRecentTransactions() {
    const list = document.getElementById('recentList');
    if (!list) return;
    const recent = getUserTransactions().slice(-6).reverse();
    if (!recent.length) {
        list.innerHTML = '<div class="empty-state"><i class="fas fa-inbox"></i><p>Hozircha tranzaksiyalar yo\'q</p></div>';
        return;
    }
    list.innerHTML = recent.map(t => transactionItemHTML(t)).join('');
}

function transactionItemHTML(t) {
    return `
    <div class="transaction-item ${t.type}">
        <span class="transaction-category">${categoryIcons[t.category] || '📦'}</span>
        <div class="transaction-info">
            <div class="transaction-details">
                <h4>${escapeHtml(t.description)}</h4>
                <p>${t.category} • ${t.dateString}</p>
            </div>
        </div>
        <span class="transaction-amount ${t.type}">${t.type === 'income' ? '+' : '-'}${formatMoney(t.amount)}</span>
        <button class="delete-btn" onclick="deleteTransaction(${t.id})" title="O'chirish"><i class="fas fa-trash"></i></button>
    </div>`;
}

function escapeHtml(str) {
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function loadAllTransactions() {
    const list = document.getElementById('allTransactionsList');
    const summary = document.getElementById('transactionsSummary');
    if (!list) return;
    const period = document.getElementById('filterPeriod')?.value || 'all';
    const cat = document.getElementById('filterCategory')?.value || 'all';
    const type = document.getElementById('filterType')?.value || 'all';
    const now = new Date();
    let filtered = getUserTransactions().filter(t => {
        const d = new Date(t.date);
        if (period === 'today') return d.toDateString() === now.toDateString();
        if (period === 'week') return d >= new Date(now - 7*86400000);
        if (period === 'month') return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        return true;
    }).filter(t => cat === 'all' || t.category === cat)
      .filter(t => type === 'all' || t.type === type);

    if (summary) {
        const inc = filtered.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
        const exp = filtered.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
        summary.innerHTML = `
            <div class="summary-pill income"><i class="fas fa-arrow-up"></i> ${formatMoney(inc)}</div>
            <div class="summary-pill expense"><i class="fas fa-arrow-down"></i> ${formatMoney(exp)}</div>
            <div class="summary-pill balance"><i class="fas fa-wallet"></i> ${formatMoney(inc - exp)}</div>
            <span class="summary-count">${filtered.length} ta tranzaksiya</span>
        `;
    }

    if (!filtered.length) {
        list.innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><p>Tranzaksiyalar topilmadi</p></div>';
        return;
    }
    list.innerHTML = [...filtered].reverse().map(t => transactionItemHTML(t)).join('');
}

// ========== BUDGET ==========
function getUserBudgets() { return userBudgets[currentUser] || {}; }
function saveUserBudgets(b) { userBudgets[currentUser] = b; localStorage.setItem('userBudgets', JSON.stringify(userBudgets)); }

function loadBudgetPage() {
    const budgetList = document.getElementById('budgetList');
    const overallCard = document.getElementById('budgetOverallCard');
    const monthInfo = document.getElementById('budgetMonthInfo');
    if (!budgetList) return;

    const now = new Date();
    const monthName = now.toLocaleDateString('uz-UZ', { month: 'long', year: 'numeric' });
    if (monthInfo) monthInfo.innerHTML = `<i class="fas fa-calendar"></i> ${monthName}`;

    const budgets = getUserBudgets();
    const ut = getUserTransactions().filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && t.type === 'expense';
    });

    const totalBudget = Object.values(budgets).reduce((s,b) => s + b, 0);
    const totalSpent = ut.reduce((s,t) => s + t.amount, 0);
    const pct = totalBudget > 0 ? Math.min((totalSpent / totalBudget) * 100, 100) : 0;
    const color = pct >= 90 ? '#ef4444' : pct >= 70 ? '#f59e0b' : '#10b981';

    if (overallCard) {
        overallCard.innerHTML = `
            <div class="budget-overall-info">
                <div><span class="budget-label">Jami byudjet</span><span class="budget-val">${formatMoney(totalBudget)}</span></div>
                <div><span class="budget-label">Sarflangan</span><span class="budget-val" style="color:${color}">${formatMoney(totalSpent)}</span></div>
                <div><span class="budget-label">Qolgan</span><span class="budget-val" style="color:#10b981">${formatMoney(Math.max(totalBudget - totalSpent, 0))}</span></div>
            </div>
            <div class="budget-progress-bar"><div class="budget-progress-fill" style="width:${pct}%;background:${color}"></div></div>
            <p class="budget-pct-text">${pct.toFixed(1)}% sarflandi</p>
        `;
    }

    if (!Object.keys(budgets).length) {
        budgetList.innerHTML = '<div class="empty-state"><i class="fas fa-bullseye"></i><p>Byudjet qo\'shilmagan. "Byudjet Qo\'shish" tugmasini bosing.</p></div>';
        return;
    }

    const allCats = getAllCategories();
    budgetList.innerHTML = Object.entries(budgets).map(([cat, limit]) => {
        const spent = ut.filter(t => t.category === cat).reduce((s,t) => s + t.amount, 0);
        const p = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
        const c = p >= 90 ? '#ef4444' : p >= 70 ? '#f59e0b' : '#10b981';
        return `
        <div class="budget-card">
            <div class="budget-card-header">
                <span class="budget-cat-icon">${allCats[cat] || '📦'}</span>
                <div class="budget-card-info">
                    <h4>${cat}</h4>
                    <p>${formatMoney(spent)} / ${formatMoney(limit)}</p>
                </div>
                <button class="budget-delete-btn" onclick="deleteBudget('${cat}')"><i class="fas fa-trash"></i></button>
            </div>
            <div class="budget-progress-bar">
                <div class="budget-progress-fill" style="width:${p}%;background:${c}"></div>
            </div>
            <div class="budget-card-footer">
                <span style="color:${c}">${p.toFixed(1)}%</span>
                <span style="color:#10b981">Qolgan: ${formatMoney(Math.max(limit - spent, 0))}</span>
            </div>
        </div>`;
    }).join('');
}

window.showAddBudgetModal = function() {
    const allCats = getAllCategories();
    const budgets = getUserBudgets();
    const modal = createModal(`
        <div class="modal-header">
            <h2><i class="fas fa-bullseye"></i> Byudjet Qo'shish</h2>
            <button class="modal-close" onclick="this.closest('.modal-overlay').remove()"><i class="fas fa-times"></i></button>
        </div>
        <form id="addBudgetForm" class="modal-form">
            <div class="form-group">
                <label>Kategoriya</label>
                <select id="budgetCategory" required>
                    <option value="">Tanlang</option>
                    ${Object.keys(allCats).map(c => `<option value="${c}">${allCats[c]} ${c}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label>Oylik limit (so'm)</label>
                <input type="number" id="budgetLimit" placeholder="Masalan: 500000" min="1000" required>
            </div>
            <div class="modal-actions">
                <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">Bekor</button>
                <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Saqlash</button>
            </div>
        </form>
    `);
    document.getElementById('addBudgetForm').addEventListener('submit', e => {
        e.preventDefault();
        const cat = document.getElementById('budgetCategory').value;
        const limit = parseFloat(document.getElementById('budgetLimit').value);
        if (!cat || !limit || limit <= 0) return;
        const b = getUserBudgets();
        b[cat] = limit;
        saveUserBudgets(b);
        modal.remove();
        loadBudgetPage();
        showNotification('Byudjet saqlandi!', 'success');
    });
};

window.deleteBudget = function(cat) {
    showConfirmDialog(`"${cat}" byudjetini o'chirmoqchimisiz?`, () => {
        const b = getUserBudgets();
        delete b[cat];
        saveUserBudgets(b);
        loadBudgetPage();
        showNotification('Byudjet o\'chirildi', 'info');
    });
};

function checkBudgetAlerts() {
    const banner = document.getElementById('budgetAlertBanner');
    if (!banner) return;
    const budgets = getUserBudgets();
    const now = new Date();
    const ut = getUserTransactions().filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() && t.type === 'expense';
    });
    const alerts = [];
    Object.entries(budgets).forEach(([cat, limit]) => {
        const spent = ut.filter(t => t.category === cat).reduce((s,t) => s + t.amount, 0);
        const pct = (spent / limit) * 100;
        if (pct >= 100) alerts.push(`<span class="alert-danger">🚨 <b>${cat}</b>: byudjet tugadi!</span>`);
        else if (pct >= 80) alerts.push(`<span class="alert-warning">⚠️ <b>${cat}</b>: ${pct.toFixed(0)}% sarflandi</span>`);
    });
    if (alerts.length) {
        banner.style.display = 'flex';
        banner.innerHTML = `<i class="fas fa-bell"></i> ${alerts.join(' &nbsp;|&nbsp; ')}`;
    } else {
        banner.style.display = 'none';
    }
}

// ========== STATISTICS ==========
let incomeChart = null;
let expenseChart = null;
let currentChartView = 'both';

function loadStatistics() {
    renderTradingTicker();
    renderTradingCharts();
    renderTradingSummary();
    loadCategoryBreakdown();
}

function renderTradingTicker() {
    const row = document.getElementById('tradingTickerRow');
    if (!row) return;
    const ut = getUserTransactions();
    const now = new Date();
    const thisMonth = ut.filter(t => {
        const d = new Date(t.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const lastMonth = ut.filter(t => {
        const d = new Date(t.date);
        const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d.getMonth() === lm.getMonth() && d.getFullYear() === lm.getFullYear();
    });
    const inc = thisMonth.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
    const exp = thisMonth.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
    const lastInc = lastMonth.filter(t => t.type === 'income').reduce((s,t) => s+t.amount, 0);
    const lastExp = lastMonth.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
    const incChange = lastInc > 0 ? (((inc - lastInc) / lastInc) * 100).toFixed(2) : 0;
    const expChange = lastExp > 0 ? (((exp - lastExp) / lastExp) * 100).toFixed(2) : 0;
    const balance = inc - exp;
    const lastBalance = lastInc - lastExp;
    const balChange = lastBalance !== 0 ? (((balance - lastBalance) / Math.abs(lastBalance)) * 100).toFixed(2) : 0;

    row.innerHTML = `
        <div class="ticker-item">
            <span class="ticker-label">DAROMAD/OY</span>
            <span class="ticker-value income">${formatMoney(inc)}</span>
            <span class="ticker-change ${incChange >= 0 ? 'up' : 'down'}">
                <i class="fas fa-caret-${incChange >= 0 ? 'up' : 'down'}"></i>${Math.abs(incChange)}%
            </span>
        </div>
        <div class="ticker-divider"></div>
        <div class="ticker-item">
            <span class="ticker-label">XARAJAT/OY</span>
            <span class="ticker-value expense">${formatMoney(exp)}</span>
            <span class="ticker-change ${expChange <= 0 ? 'up' : 'down'}">
                <i class="fas fa-caret-${expChange <= 0 ? 'down' : 'up'}"></i>${Math.abs(expChange)}%
            </span>
        </div>
        <div class="ticker-divider"></div>
        <div class="ticker-item">
            <span class="ticker-label">SALDO</span>
            <span class="ticker-value ${balance >= 0 ? 'income' : 'expense'}">${formatMoney(balance)}</span>
            <span class="ticker-change ${balChange >= 0 ? 'up' : 'down'}">
                <i class="fas fa-caret-${balChange >= 0 ? 'up' : 'down'}"></i>${Math.abs(balChange)}%
            </span>
        </div>
        <div class="ticker-divider"></div>
        <div class="ticker-item">
            <span class="ticker-label">TRANZAKSIYALAR</span>
            <span class="ticker-value">${ut.length}</span>
            <span class="ticker-change neutral"><i class="fas fa-minus"></i> jami</span>
        </div>
    `;
}

function renderTradingCharts() {
    const data = getChartData(currentStatsPeriod);
    const view = currentChartView;

    const incPanel = document.getElementById('incomeChartPanel');
    const expPanel = document.getElementById('expenseChartPanel');
    if (incPanel) incPanel.style.display = (view === 'expense') ? 'none' : 'block';
    if (expPanel) expPanel.style.display = (view === 'income') ? 'none' : 'block';

    // Income chart
    if (view !== 'expense') {
        const incCtx = document.getElementById('incomeChart');
        if (incCtx) {
            if (incomeChart) { incomeChart.destroy(); incomeChart = null; }
            const maxInc = Math.max(...data.income, 1);
            incomeChart = new Chart(incCtx, {
                type: 'line',
                data: {
                    labels: data.labels,
                    datasets: [{
                        label: 'Daromad',
                        data: data.income,
                        borderColor: '#10b981',
                        borderWidth: 2.5,
                        pointBackgroundColor: '#10b981',
                        pointBorderColor: '#0a0e27',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 8,
                        fill: true,
                        backgroundColor: (ctx) => {
                            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
                            g.addColorStop(0, 'rgba(16,185,129,0.35)');
                            g.addColorStop(1, 'rgba(16,185,129,0.01)');
                            return g;
                        },
                        tension: 0.45,
                    }]
                },
                options: tradingChartOptions('#10b981', data.income, 'Daromad')
            });
            updateChartMeta('incomeChartMeta', data.income, '#10b981', 'income');
        }
    }

    // Expense chart
    if (view !== 'income') {
        const expCtx = document.getElementById('expenseChart');
        if (expCtx) {
            if (expenseChart) { expenseChart.destroy(); expenseChart = null; }
            expenseChart = new Chart(expCtx, {
                type: 'line',
                data: {
                    labels: data.labels,
                    datasets: [{
                        label: 'Xarajat',
                        data: data.expense,
                        borderColor: '#ef4444',
                        borderWidth: 2.5,
                        pointBackgroundColor: '#ef4444',
                        pointBorderColor: '#0a0e27',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 8,
                        fill: true,
                        backgroundColor: (ctx) => {
                            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, ctx.chart.height);
                            g.addColorStop(0, 'rgba(239,68,68,0.35)');
                            g.addColorStop(1, 'rgba(239,68,68,0.01)');
                            return g;
                        },
                        tension: 0.45,
                    }]
                },
                options: tradingChartOptions('#ef4444', data.expense, 'Xarajat')
            });
            updateChartMeta('expenseChartMeta', data.expense, '#ef4444', 'expense');
        }
    }
}

function tradingChartOptions(color, dataArr, label) {
    const max = Math.max(...dataArr, 1);
    const min = Math.min(...dataArr.filter(v => v > 0), 0);
    return {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'rgba(10,14,39,0.95)',
                borderColor: color,
                borderWidth: 1,
                titleColor: '#a0aec0',
                bodyColor: '#fff',
                padding: 12,
                callbacks: {
                    label: ctx => ` ${formatMoney(ctx.parsed.y)}`
                }
            },
            crosshair: false,
        },
        scales: {
            x: {
                ticks: { color: '#718096', font: { size: 11 }, maxRotation: 0 },
                grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                border: { color: 'rgba(255,255,255,0.08)' }
            },
            y: {
                beginAtZero: true,
                ticks: {
                    color: '#718096', font: { size: 11 },
                    callback: v => v >= 1000000 ? (v/1000000).toFixed(1)+'M' : v >= 1000 ? (v/1000).toFixed(0)+'K' : v
                },
                grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                border: { color: 'rgba(255,255,255,0.08)' }
            }
        },
        animation: { duration: 600, easing: 'easeInOutQuart' }
    };
}

function updateChartMeta(elId, dataArr, color, type) {
    const el = document.getElementById(elId);
    if (!el) return;
    const last = dataArr[dataArr.length - 1] || 0;
    const prev = dataArr[dataArr.length - 2] || 0;
    const change = prev > 0 ? (((last - prev) / prev) * 100).toFixed(2) : 0;
    const isUp = change >= 0;
    const goodUp = type === 'income';
    const positive = goodUp ? isUp : !isUp;
    el.innerHTML = `
        <span class="chart-meta-val" style="color:${color}">${formatMoney(last)}</span>
        <span class="chart-meta-change ${positive ? 'up' : 'down'}">
            <i class="fas fa-caret-${isUp ? 'up' : 'down'}"></i>${Math.abs(change)}%
        </span>
        <span class="chart-meta-label">oxirgi davr</span>
    `;
}

function renderTradingSummary() {
    const row = document.getElementById('tradingSummaryRow');
    if (!row) return;
    const data = getChartData(currentStatsPeriod);
    const totalInc = data.income.reduce((s,v) => s+v, 0);
    const totalExp = data.expense.reduce((s,v) => s+v, 0);
    const maxInc = Math.max(...data.income);
    const maxExp = Math.max(...data.expense);
    const avgInc = totalInc / (data.income.filter(v => v > 0).length || 1);
    const avgExp = totalExp / (data.expense.filter(v => v > 0).length || 1);
    const savingsRate = totalInc > 0 ? (((totalInc - totalExp) / totalInc) * 100).toFixed(1) : 0;

    row.innerHTML = `
        <div class="trading-stat-card">
            <span class="ts-label">Jami Daromad</span>
            <span class="ts-val income">${formatMoney(totalInc)}</span>
        </div>
        <div class="trading-stat-card">
            <span class="ts-label">Jami Xarajat</span>
            <span class="ts-val expense">${formatMoney(totalExp)}</span>
        </div>
        <div class="trading-stat-card">
            <span class="ts-label">Eng Yuqori Daromad</span>
            <span class="ts-val income">${formatMoney(maxInc)}</span>
        </div>
        <div class="trading-stat-card">
            <span class="ts-label">Eng Yuqori Xarajat</span>
            <span class="ts-val expense">${formatMoney(maxExp)}</span>
        </div>
        <div class="trading-stat-card">
            <span class="ts-label">O'rtacha Daromad</span>
            <span class="ts-val">${formatMoney(Math.round(avgInc))}</span>
        </div>
        <div class="trading-stat-card">
            <span class="ts-label">Tejash Darajasi</span>
            <span class="ts-val ${savingsRate >= 0 ? 'income' : 'expense'}">${savingsRate}%</span>
        </div>
    `;
}

function getChartData(period) {
    const ut = getUserTransactions();
    const now = new Date();
    let labels = [], income = [], expense = [];
    if (period === 'daily') {
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now - i * 86400000);
            const ds = d.toLocaleDateString('uz-UZ');
            labels.push(ds);
            income.push(ut.filter(t => t.type === 'income' && t.dateString === ds).reduce((s,t) => s+t.amount, 0));
            expense.push(ut.filter(t => t.type === 'expense' && t.dateString === ds).reduce((s,t) => s+t.amount, 0));
        }
    } else if (period === 'monthly') {
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            labels.push(d.toLocaleDateString('uz-UZ', { month: 'short', year: '2-digit' }));
            income.push(ut.filter(t => { const td = new Date(t.date); return t.type==='income' && td.getMonth()===d.getMonth() && td.getFullYear()===d.getFullYear(); }).reduce((s,t) => s+t.amount, 0));
            expense.push(ut.filter(t => { const td = new Date(t.date); return t.type==='expense' && td.getMonth()===d.getMonth() && td.getFullYear()===d.getFullYear(); }).reduce((s,t) => s+t.amount, 0));
        }
    } else {
        for (let i = 2; i >= 0; i--) {
            const y = now.getFullYear() - i;
            labels.push(y.toString());
            income.push(ut.filter(t => t.type==='income' && new Date(t.date).getFullYear()===y).reduce((s,t) => s+t.amount, 0));
            expense.push(ut.filter(t => t.type==='expense' && new Date(t.date).getFullYear()===y).reduce((s,t) => s+t.amount, 0));
        }
    }
    return { labels, income, expense };
}

function loadCategoryBreakdown() {
    const bd = document.getElementById('categoryBreakdown');
    if (!bd) return;
    const ut = getUserTransactions();
    const total = ut.filter(t => t.type === 'expense').reduce((s,t) => s+t.amount, 0);
    if (!total) { bd.innerHTML = '<div class="empty-state"><i class="fas fa-chart-pie"></i><p>Xarajatlar yo\'q</p></div>'; return; }
    const cats = {};
    ut.filter(t => t.type === 'expense').forEach(t => { cats[t.category] = (cats[t.category] || 0) + t.amount; });
    bd.innerHTML = Object.entries(cats).sort((a,b) => b[1]-a[1]).map(([cat, amt]) => {
        const pct = ((amt / total) * 100).toFixed(1);
        return `<div class="category-card">
            <div class="category-header"><span class="category-icon">${categoryIcons[cat]||'📦'}</span><span class="category-name">${cat}</span></div>
            <div class="category-amount">${formatMoney(amt)}</div>
            <div class="category-percentage">${pct}% jami xarajatdan</div>
            <div class="cat-progress"><div class="cat-progress-fill" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');
}

// ========== CATEGORIES ==========
function loadCategories() {
    const cs = document.getElementById('categoryStats');
    if (!cs) return;
    const ut = getUserTransactions();
    const allCats = getAllCategories();
    const data = {};
    Object.keys(allCats).forEach(c => { data[c] = { count:0, total:0, icon:allCats[c] }; });
    ut.filter(t => t.type === 'expense').forEach(t => {
        if (data[t.category]) { data[t.category].count++; data[t.category].total += t.amount; }
    });
    const custom = customCategories[currentUser] || [];
    cs.innerHTML = Object.entries(data).sort((a,b) => b[1].total - a[1].total).map(([cat, d]) => `
        <div class="category-card">
            <div class="category-header">
                <span class="category-icon">${d.icon}</span>
                <span class="category-name">${cat}</span>
                ${custom.some(c => c.id === cat) ? `<button class="category-delete-btn" onclick="deleteCategory('${cat}')"><i class="fas fa-trash"></i></button>` : ''}
            </div>
            <div class="category-amount">${formatMoney(d.total)}</div>
            <div class="category-percentage">${d.count} ta tranzaksiya</div>
        </div>
    `).join('') + `
        <div class="category-card add-category-card" onclick="showAddCategoryModal()">
            <div class="add-category-icon"><i class="fas fa-plus"></i></div>
            <h3>Yangi Kategoriya</h3>
            <p>Kategoriya qo'shish</p>
        </div>`;
}

function updateCategorySelects() {
    const allCats = getAllCategories();
    const opts = Object.keys(allCats).map(c => `<option value="${c}">${allCats[c]} ${c}</option>`).join('');
    const catSel = document.getElementById('category');
    if (catSel) catSel.innerHTML = '<option value="">Tanlang</option>' + opts;
    const filterCat = document.getElementById('filterCategory');
    if (filterCat) filterCat.innerHTML = '<option value="all">Barcha kategoriyalar</option>' + Object.keys(allCats).map(c => `<option value="${c}">${c}</option>`).join('');
}

window.showAddCategoryModal = function() {
    const modal = createModal(`
        <div class="modal-header">
            <h2><i class="fas fa-plus-circle"></i> Yangi Kategoriya</h2>
            <button class="modal-close" onclick="this.closest('.modal-overlay').remove()"><i class="fas fa-times"></i></button>
        </div>
        <form id="addCategoryForm" class="modal-form">
            <div class="form-group"><label>Kategoriya Nomi</label>
                <input type="text" id="newCategoryName" placeholder="Masalan: Sayohat" required></div>
            <div class="form-group"><label>Emoji Tanlang</label>
                <input type="text" id="newCategoryIcon" placeholder="Emoji tanlang" readonly required></div>
            <div class="emoji-picker">
                ${['🏠','🚗','✈️','🎬','💼','🎨','⚽','🎵','📱','💻','🎁','🛍️','☕','🏋️','📚','🎮','🛒','💊','🐕','🌳','🔧','💡','🎓','💳','🍕','🎭','🏖️','🚀'].map(e =>
                    `<button type="button" class="emoji-btn" onclick="selectEmoji('${e}',this)">${e}</button>`).join('')}
            </div>
            <div class="modal-actions">
                <button type="button" class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">Bekor</button>
                <button type="submit" class="btn-primary"><i class="fas fa-check"></i> Qo'shish</button>
            </div>
        </form>
    `);
    document.getElementById('addCategoryForm').addEventListener('submit', e => {
        e.preventDefault();
        const name = document.getElementById('newCategoryName').value.trim().toLowerCase();
        const icon = document.getElementById('newCategoryIcon').value.trim();
        if (!name || !icon) { showNotification('Nom va emoji kiriting', 'error'); return; }
        if (getAllCategories()[name]) { showNotification('Bu kategoriya mavjud', 'error'); return; }
        if (!customCategories[currentUser]) customCategories[currentUser] = [];
        customCategories[currentUser].push({ id: name, icon, createdAt: new Date().toISOString() });
        localStorage.setItem('customCategories', JSON.stringify(customCategories));
        categoryIcons = getAllCategories();
        updateCategorySelects();
        loadCategories();
        modal.remove();
        showNotification('Kategoriya qo\'shildi!', 'success');
    });
};

window.selectEmoji = function(emoji, btn) {
    document.getElementById('newCategoryIcon').value = emoji;
    document.querySelectorAll('.emoji-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
};

window.deleteCategory = function(id) {
    showConfirmDialog(`"${id}" kategoriyasini o'chirmoqchimisiz?`, () => {
        if (customCategories[currentUser]) {
            customCategories[currentUser] = customCategories[currentUser].filter(c => c.id !== id);
            localStorage.setItem('customCategories', JSON.stringify(customCategories));
            categoryIcons = getAllCategories();
            updateCategorySelects();
            loadCategories();
            showNotification('Kategoriya o\'chirildi', 'info');
        }
    });
};

// ========== USERS PAGE ==========
function loadUsersPage() {
    const list = document.getElementById('usersPageList');
    if (!list) return;
    if (!users.length) {
        list.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><p>Foydalanuvchilar yo\'q</p></div>';
        return;
    }
    const sorted = [...users].sort((a,b) => new Date(b.lastLogin) - new Date(a.lastLogin));
    list.innerHTML = sorted.map(user => {
        const isCurrent = user.name === currentUser;
        const joined = user.joinedDate
            ? new Date(user.joinedDate).toLocaleDateString('uz-UZ', { year:'numeric', month:'long', day:'numeric' })
            : '—';
        return `
        <div class="user-card ${isCurrent ? 'current-user' : ''}">
            <div class="user-card-header">
                <img src="${user.profileImage}" alt="${escapeHtml(user.name)}" class="user-card-avatar">
                <div class="user-card-info">
                    <h3>${escapeHtml(user.name)}</h3>
                    <p>${isCurrent ? '🟢 Aktiv foydalanuvchi' : '⚫ Offline'}</p>
                </div>
                ${isCurrent ? '<div class="user-card-badge">Siz</div>' : ''}
            </div>
            <div class="user-card-joined">
                <i class="fas fa-calendar-alt"></i>
                <span>Ro'yxatdan o'tgan: ${joined}</span>
            </div>
        </div>`;
    }).join('');
}

// ========== PROFILE PAGE ==========
function loadProfilePage() {
    const container = document.getElementById('profilePageContainer');
    if (!container) return;
    const user = users.find(u => u.name === currentUser);
    if (!user) return;
    const joined = user.joinedDate ? new Date(user.joinedDate).toLocaleDateString('uz-UZ', { year:'numeric', month:'long', day:'numeric' }) : '—';
    const txCount = getUserTransactions().length;
    container.innerHTML = `
    <div class="profile-page-card">
        <div class="profile-page-avatar-wrap">
            <img src="${user.profileImage}" alt="${escapeHtml(user.name)}" class="profile-page-avatar" id="profilePageAvatar">
            <label class="profile-avatar-edit" for="profileAvatarInput" title="Rasmni o'zgartirish">
                <i class="fas fa-camera"></i>
            </label>
            <input type="file" id="profileAvatarInput" accept="image/*" style="display:none" onchange="updateProfileAvatar(this)">
        </div>
        <div class="profile-page-info">
            <h2 id="profileDisplayName">${escapeHtml(user.name)}</h2>
            <p class="profile-badge"><i class="fas fa-crown"></i> Premium Akkaunt</p>
        </div>
        <div class="profile-stats-row">
            <div class="profile-stat"><i class="fas fa-exchange-alt"></i><span>${txCount}</span><small>Tranzaksiya</small></div>
            <div class="profile-stat"><i class="fas fa-calendar"></i><span>${joined}</span><small>Qo'shilgan</small></div>
            <div class="profile-stat"><i class="fas fa-envelope"></i><span>${escapeHtml(user.email)}</span><small>Email</small></div>
        </div>
    </div>
    <div class="profile-edit-card">
        <h3><i class="fas fa-edit"></i> Ma'lumotlarni Tahrirlash</h3>
        <form id="profileEditForm" class="profile-edit-form">
            <div class="form-group"><label>To'liq ism</label>
                <input type="text" id="editName" value="${escapeHtml(user.name)}" required></div>
            <div class="form-group"><label>Email</label>
                <input type="email" id="editEmail" value="${escapeHtml(user.email)}" required></div>
            <div class="form-group"><label>Telefon</label>
                <input type="tel" id="editPhone" value="${escapeHtml(user.phone || '')}"></div>
            <div class="profile-edit-divider">Parolni o'zgartirish (ixtiyoriy)</div>
            <div class="form-group"><label>Joriy parol</label>
                <input type="password" id="editCurrentPassword" placeholder="Joriy parol"></div>
            <div class="form-group"><label>Yangi parol</label>
                <input type="password" id="editNewPassword" placeholder="Yangi parol (kamida 6 belgi)"></div>
            <button type="submit" class="submit-button"><i class="fas fa-save"></i> Saqlash</button>
        </form>
    </div>
    <div class="profile-danger-card">
        <h3><i class="fas fa-exclamation-triangle"></i> Xavfli Zona</h3>
        <button class="danger-btn" onclick="exportCSV()"><i class="fas fa-download"></i> Ma'lumotlarni Eksport (CSV)</button>
        <button class="danger-btn danger-red" onclick="confirmDeleteAccount()"><i class="fas fa-user-slash"></i> Akkauntni O'chirish</button>
    </div>`;

    document.getElementById('profileEditForm').addEventListener('submit', e => {
        e.preventDefault();
        const newName = document.getElementById('editName').value.trim();
        const newEmail = document.getElementById('editEmail').value.trim();
        const newPhone = document.getElementById('editPhone').value.trim();
        const curPass = document.getElementById('editCurrentPassword').value;
        const newPass = document.getElementById('editNewPassword').value;
        if (!newName || newName.length < 3) { showNotification('Ism kamida 3 ta harf', 'error'); return; }
        if (!isValidEmail(newEmail)) { showNotification('To\'g\'ri email kiriting', 'error'); return; }
        const emailTaken = users.find(u => u.email === newEmail && u.name !== currentUser);
        if (emailTaken) { showNotification('Bu email band', 'error'); return; }
        if (curPass || newPass) {
            if (!curPass) { showNotification('Joriy parolni kiriting', 'error'); return; }
            if (user.password !== hashPassword(curPass)) { showNotification('Joriy parol noto\'g\'ri', 'error'); return; }
            if (!newPass || newPass.length < 6) { showNotification('Yangi parol kamida 6 belgi', 'error'); return; }
            user.password = hashPassword(newPass);
        }
        const oldName = user.name;
        user.name = newName; user.email = newEmail; user.phone = newPhone;
        if (oldName !== newName) {
            transactions.forEach(t => { if (t.user === oldName) t.user = newName; });
            saveToLocalStorage();
            if (customCategories[oldName]) { customCategories[newName] = customCategories[oldName]; delete customCategories[oldName]; localStorage.setItem('customCategories', JSON.stringify(customCategories)); }
            if (userThemes[oldName]) { userThemes[newName] = userThemes[oldName]; delete userThemes[oldName]; localStorage.setItem('userThemes', JSON.stringify(userThemes)); }
            if (userBudgets[oldName]) { userBudgets[newName] = userBudgets[oldName]; delete userBudgets[oldName]; localStorage.setItem('userBudgets', JSON.stringify(userBudgets)); }
            currentUser = newName;
            localStorage.setItem('currentUser', currentUser);
        }
        localStorage.setItem('users', JSON.stringify(users));
        updateCurrentDate();
        loadProfilePage();
        showNotification('Profil yangilandi!', 'success');
    });
}

window.updateProfileAvatar = function(input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    if (file.size > 2 * 1024 * 1024) { showNotification('Rasm 2MB dan kichik bo\'lishi kerak', 'error'); return; }
    const reader = new FileReader();
    reader.onload = e => {
        const user = users.find(u => u.name === currentUser);
        if (!user) return;
        user.profileImage = e.target.result;
        localStorage.setItem('users', JSON.stringify(users));
        const pa = document.getElementById('profilePageAvatar');
        if (pa) pa.src = e.target.result;
        const si = document.getElementById('sidebarProfileImg');
        if (si) si.src = e.target.result;
        const hi = document.getElementById('headerProfileImg');
        if (hi) hi.src = e.target.result;
        showNotification('Rasm yangilandi!', 'success');
    };
    reader.readAsDataURL(file);
};

window.confirmDeleteAllData = function() {
    showConfirmDialog('BARCHA tranzaksiyalaringiz o\'chiriladi. Davom etasizmi?', () => {
        transactions = transactions.filter(t => t.user !== currentUser);
        saveToLocalStorage();
        updateAllStats();
        showNotification('Barcha ma\'lumotlar o\'chirildi', 'info');
        loadProfilePage();
    });
};

window.confirmDeleteAccount = function() {
    // 2-bosqichli tasdiqlash — birinchi ogohlantirish
    showConfirmDialog(
        `"${escapeHtml(currentUser)}" akkauntini butunlay o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi!`,
        () => {
            // Ikkinchi tasdiqlash — yanada qat'iy
            showConfirmDialog(
                'Haqiqatan ham o\'chirmoqchimisiz? Barcha ma\'lumotlar, tranzaksiyalar va sozlamalar o\'chib ketadi.',
                () => {
                    deleteCurrentAccount();
                }
            );
        }
    );
};

function deleteCurrentAccount() {
    const name = currentUser;

    // 1. Tranzaksiyalarni o'chirish
    transactions = transactions.filter(t => t.user !== name);
    saveToLocalStorage();

    // 2. Kategoriyalarni o'chirish
    if (customCategories[name]) {
        delete customCategories[name];
        localStorage.setItem('customCategories', JSON.stringify(customCategories));
    }

    // 3. Temani o'chirish
    if (userThemes[name]) {
        delete userThemes[name];
        localStorage.setItem('userThemes', JSON.stringify(userThemes));
    }

    // 4. Byudjetni o'chirish
    if (userBudgets[name]) {
        delete userBudgets[name];
        localStorage.setItem('userBudgets', JSON.stringify(userBudgets));
    }

    // 5. Oldingi statistikani o'chirish
    const prevStats = JSON.parse(localStorage.getItem('previousStats')) || {};
    if (prevStats[name]) {
        delete prevStats[name];
        localStorage.setItem('previousStats', JSON.stringify(prevStats));
    }

    // 6. Users massividan o'chirish
    users = users.filter(u => u.name !== name);
    localStorage.setItem('users', JSON.stringify(users));

    // 7. Sessiyani tozalash
    currentUser = null;
    localStorage.removeItem('currentUser');

    // 8. Login sahifasiga qaytish
    showLanding();
    showNotification('Akkaunt muvaffaqiyatli o\'chirildi', 'info');
}

// ========== CSV EXPORT ==========
window.exportCSV = function() {
    const ut = getUserTransactions();
    if (!ut.length) { showNotification('Eksport qilish uchun tranzaksiyalar yo\'q', 'error'); return; }
    const header = 'Sana,Tavsif,Kategoriya,Turi,Summa\n';
    const rows = ut.map(t => `"${t.dateString}","${t.description}","${t.category}","${t.type === 'income' ? 'Daromad' : 'Xarajat'}","${t.amount}"`).join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `moneymaster_${currentUser}_${new Date().toLocaleDateString('uz-UZ')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    showNotification('CSV fayl yuklab olindi!', 'success');
};

// ========== UTILITY ==========
function formatMoney(amount) {
    return new Intl.NumberFormat('uz-UZ').format(Math.round(amount)) + ' so\'m';
}

function updateCurrentDate() {
    const el = document.getElementById('currentDate');
    if (el) el.textContent = new Date().toLocaleDateString('uz-UZ', { weekday:'short', year:'numeric', month:'short', day:'numeric' });
    const user = users.find(u => u.name === currentUser);
    const set = (id, val) => { const e = document.getElementById(id); if (e) e.textContent = val; };
    set('userName', currentUser || '');
    set('sidebarUserName', currentUser || '');
    if (currentUser) {
        const names = currentUser.split(' ');
        const initials = names.map(n => n.charAt(0).toUpperCase()).join('').substring(0, 2);
        const ui = document.getElementById('userInitials');
        if (ui) ui.textContent = initials;
    }
    if (user) {
        const si = document.getElementById('sidebarProfileImg');
        if (si) si.src = user.profileImage;
        const hi = document.getElementById('headerProfileImg');
        if (hi) hi.src = user.profileImage;
    }
}

function showNotification(message, type = 'success') {
    const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle' };
    const colors = { success: '#10b981', error: '#ef4444', info: '#3b82f6' };
    const n = document.createElement('div');
    n.className = 'toast-notification';
    n.style.borderLeftColor = colors[type] || colors.success;
    n.innerHTML = `<i class="fas ${icons[type] || icons.success}" style="color:${colors[type]};font-size:18px;"></i><span>${escapeHtml(message)}</span>`;
    document.body.appendChild(n);
    setTimeout(() => { n.classList.add('hide'); setTimeout(() => n.remove(), 400); }, 3000);
}

function showConfirmDialog(message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
        <div class="modal-content confirm-modal">
            <div class="confirm-icon"><i class="fas fa-question-circle"></i></div>
            <p class="confirm-message">${escapeHtml(message)}</p>
            <div class="modal-actions">
                <button class="btn-secondary" id="confirmNo">Bekor</button>
                <button class="btn-primary btn-danger-confirm" id="confirmYes">Ha, davom eting</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);
    document.getElementById('confirmYes').onclick = () => { overlay.remove(); onConfirm(); };
    document.getElementById('confirmNo').onclick = () => overlay.remove();
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
}

function createModal(html) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `<div class="modal-content">${html}</div>`;
    document.body.appendChild(overlay);
    overlay.addEventListener('click', e => { if (e.target === overlay) overlay.remove(); });
    return overlay;
}

// ========== EVENT LISTENERS ==========
function initEventListeners() {
    ['filterPeriod','filterCategory','filterType'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('change', loadAllTransactions);
    });

    // Trading period buttons
    document.querySelectorAll('.trading-period-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.trading-period-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentStatsPeriod = btn.dataset.period;
            renderTradingCharts();
            renderTradingTicker();
            renderTradingSummary();
        });
    });

    // Trading pair (chart view) buttons
    document.querySelectorAll('.trading-pair-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.trading-pair-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentChartView = btn.dataset.chart;
            renderTradingCharts();
        });
    });
}

// ========== INIT ==========
window.addEventListener('DOMContentLoaded', () => {
    initLoginForm();
    initDashboardNav();
    initQuickAddForm();
    initEventListeners();
    initLandingBackground();
    if (currentUser) {
        showDashboard();
    } else {
        showLanding();
    }
});

// Live email check
window.liveEmailCheck = function(input) {
    const icon = document.getElementById('loginEmailValid');
    if (!icon) return;
    const valid = isValidEmail(input.value.trim());
    const exists = valid && users.find(u => u.email === input.value.trim());
    if (valid && exists) {
        icon.innerHTML = '<i class="fas fa-check-circle" style="color:#10b981"></i>';
    } else if (valid) {
        icon.innerHTML = '<i class="fas fa-times-circle" style="color:#f59e0b"></i>';
    } else {
        icon.innerHTML = '';
    }
};

// Forgot password modal
window.showForgotModal = function() {
    const modal = createModal(`
        <div class="modal-header">
            <h2><i class="fas fa-key"></i> Parolni Tiklash</h2>
            <button class="modal-close" onclick="this.closest('.modal-overlay').remove()"><i class="fas fa-times"></i></button>
        </div>
        <div class="forgot-modal-body">
            <div class="forgot-icon">🔐</div>
            <p class="forgot-desc">Email manzilingizni kiriting. Tizimda topilsa, parolingizni ko'rsatamiz.</p>
            <div class="modal-form">
                <div class="form-group">
                    <label>Email manzil</label>
                    <input type="email" id="forgotEmail" placeholder="alisher@gmail.com" style="width:100%;padding:13px 16px;background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.1);border-radius:12px;color:#fff;font-size:15px;outline:none;">
                </div>
                <div id="forgotResult" style="margin-top:12px;"></div>
                <div class="modal-actions" style="margin-top:16px;">
                    <button class="btn-secondary" onclick="this.closest('.modal-overlay').remove()">Bekor</button>
                    <button class="btn-primary" onclick="handleForgotPassword()"><i class="fas fa-search"></i> Topish</button>
                </div>
            </div>
        </div>
    `);
};

window.handleForgotPassword = function() {
    const email = document.getElementById('forgotEmail')?.value.trim();
    const result = document.getElementById('forgotResult');
    if (!result) return;
    if (!email || !isValidEmail(email)) {
        result.innerHTML = '<p style="color:#ef4444;font-size:13px;">To\'g\'ri email kiriting</p>';
        return;
    }
    const user = users.find(u => u.email === email);
    if (!user) {
        result.innerHTML = '<p style="color:#ef4444;font-size:13px;">Bu email bilan foydalanuvchi topilmadi</p>';
        return;
    }
    result.innerHTML = `
        <div style="background:rgba(16,185,129,.1);border:1px solid rgba(16,185,129,.3);border-radius:12px;padding:14px 16px;">
            <p style="color:#10b981;font-size:13px;font-weight:600;margin-bottom:6px;">✅ Foydalanuvchi topildi!</p>
            <p style="color:#a0aec0;font-size:13px;">Ism: <b style="color:#fff">${escapeHtml(user.name)}</b></p>
            <p style="color:#a0aec0;font-size:13px;margin-top:4px;">Parolni tiklash uchun admin bilan bog'laning yoki yangi akkaunt yarating.</p>
        </div>`;
};

// Landing page live stats
function updateLandingStats() {
    const totalInc = transactions.reduce((s,t) => t.type==='income' ? s+t.amount : s, 0);
    const totalExp = transactions.reduce((s,t) => t.type==='expense' ? s+t.amount : s, 0);
    const el1 = document.getElementById('lpLiveIncome');
    const el2 = document.getElementById('lpLiveExpense');
    const el3 = document.getElementById('lpLiveUsers');
    if (el1) el1.textContent = formatMoney(totalInc);
    if (el2) el2.textContent = formatMoney(totalExp);
    if (el3) el3.textContent = users.length;
}

// Landing background init
function initLandingBackground() {
    // Floating symbols
    const syms = document.getElementById('lpSymbols');
    if (syms) {
        const items = ['$','€','£','¥','₩','💰','📈','💎','🏦','💳','🪙','💵','%','∑','≈'];
        for (let i = 0; i < 18; i++) {
            const el = document.createElement('div');
            el.className = 'lp-sym';
            el.textContent = items[Math.floor(Math.random() * items.length)];
            el.style.cssText = `
                left:${Math.random()*100}%;
                top:${Math.random()*100}%;
                font-size:${14+Math.random()*28}px;
                animation-duration:${12+Math.random()*18}s;
                animation-delay:${-Math.random()*20}s;
                opacity:${0.06+Math.random()*0.12};
            `;
            syms.appendChild(el);
        }
    }
    // Particles
    const parts = document.getElementById('lpParticles');
    if (parts) {
        for (let i = 0; i < 30; i++) {
            const p = document.createElement('div');
            p.className = 'lp-particle';
            p.style.cssText = `
                left:${Math.random()*100}%;
                top:${Math.random()*100}%;
                width:${2+Math.random()*4}px;
                height:${2+Math.random()*4}px;
                animation-duration:${4+Math.random()*8}s;
                animation-delay:${-Math.random()*8}s;
            `;
            parts.appendChild(p);
        }
    }
    updateLandingStats();
}

// ========== MOBILE NAVIGATION ==========
window.toggleMobileMenu = function(e) {
    if (e) e.preventDefault();
    const overlay = document.getElementById('mobileMoreOverlay');
    const panel = document.getElementById('mobileMorePanel');
    if (!overlay) return;
    overlay.classList.toggle('active');
    if (overlay.classList.contains('active')) {
        setTimeout(() => panel.classList.add('open'), 10);
    }
};

window.closeMobileMenu = function() {
    const overlay = document.getElementById('mobileMoreOverlay');
    const panel = document.getElementById('mobileMorePanel');
    if (!overlay) return;
    panel.classList.remove('open');
    setTimeout(() => overlay.classList.remove('active'), 300);
};

function initMobileNav() {
    // Bottom nav items
    document.querySelectorAll('.mob-nav-item[data-page]').forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            const page = item.dataset.page;
            if (!page) return;
            // Sync with sidebar
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.mob-nav-item').forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            const sidebarItem = document.querySelector(`.nav-item[data-page="${page}"]`);
            if (sidebarItem) sidebarItem.classList.add('active');
            // Show page
            document.querySelectorAll('.page-content').forEach(c => c.classList.remove('active'));
            const pageEl = document.getElementById(`${page}Page`);
            if (pageEl) pageEl.classList.add('active');
            const titles = {
                overview:'Asosiy Panel', transactions:'Tranzaksiyalar', budget:'Byudjet Rejasi',
                statistics:'Statistika', categories:'Kategoriyalar', users:'Foydalanuvchilar', profile:'Profil'
            };
            const subs = {
                overview:'Moliyaviy holatni kuzating', transactions:'Barcha kirim-chiqimlar',
                budget:'Oylik byudjetni boshqaring', statistics:'Tahlil va grafiklar',
                categories:'Xarajat toifalari', users:'Tizim foydalanuvchilari', profile:'Shaxsiy ma\'lumotlar'
            };
            document.getElementById('pageTitle').textContent = titles[page] || '';
            const sub = document.getElementById('pageSubtitle');
            if (sub) sub.textContent = subs[page] || '';
            currentPage = page;
            if (page === 'transactions') loadAllTransactions();
            if (page === 'statistics') loadStatistics();
            if (page === 'categories') loadCategories();
            if (page === 'users') loadUsersPage();
            if (page === 'budget') loadBudgetPage();
            if (page === 'profile') loadProfilePage();
        });
    });

    // More panel items
    document.querySelectorAll('.mob-more-item[data-page]').forEach(item => {
        item.addEventListener('click', e => {
            e.preventDefault();
            const page = item.dataset.page;
            if (!page) return;
            closeMobileMenu();
            // Deactivate bottom nav
            document.querySelectorAll('.mob-nav-item').forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            document.querySelectorAll('.page-content').forEach(c => c.classList.remove('active'));
            const pageEl = document.getElementById(`${page}Page`);
            if (pageEl) pageEl.classList.add('active');
            currentPage = page;
            if (page === 'categories') loadCategories();
            if (page === 'users') loadUsersPage();
            if (page === 'profile') loadProfilePage();
        });
    });
}

// Call initMobileNav on dashboard show
const _origShowDashboard = window.showDashboard;
window.showDashboard = function() {
    _origShowDashboard();
    initMobileNav();
};
