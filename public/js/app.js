/**
 * =====================================================
 * MYPASS - Main Application (Database Version)
 * =====================================================
 * 
 * This is the main application file that initializes all
 * components and handles the core application logic.
 * Uses REST API calls to communicate with the backend database.
 * 
 * Design Patterns Used:
 * 1. Singleton - SessionManager (user session management)
 * 2. Observer - NotificationSubject/UINotificationObserver (expiration alerts)
 * 3. Mediator - UIMediator (component communication)
 * 4. Builder - PasswordBuilder/PasswordDirector (password generation)
 * 5. Proxy - DataProxy/SensitiveDataHandler (data masking)
 * 6. Chain of Responsibility - RecoveryChain (password recovery)
 * =====================================================
 */

// Application state
const app = {
    currentFilter: 'all',
    currentEditItem: null,
    clipboardTimeout: null,
    clipboardClearMinutes: 1,
    passwordGeneratorCallback: null,
    vaultCache: [], // Cache vault items locally
    recoveryEmail: null // Store email during recovery process
};

// UI Notification Observer instance
let uiNotificationObserver = null;

/**
 * Initializes the application when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', function() {
    console.log('MyPass Application Initializing...');
    
    // Setup mediator handlers
    setupMediatorHandlers();
    setupAppMediatorHandlers();
    
    // Setup event listeners
    setupAuthEventListeners();
    setupVaultEventListeners();
    setupModalEventListeners();
    setupPasswordGeneratorListeners();
    setupSettingsListeners();
    
    // Setup activity tracking for auto-lock
    setupActivityTracking();
    
    // Setup session lock listener
    window.addEventListener('sessionLocked', handleSessionLock);
    
    // Check if user was previously logged in
    checkExistingSession();
    
    console.log('MyPass Application Initialized');
});

/**
 * Sets up additional mediator event handlers
 */
function setupAppMediatorHandlers() {
    // Filter vault items handler
    uiMediator.on('FILTER_ITEMS', (data) => {
        app.currentFilter = data.type;
        renderVaultItems();
        updateVaultTitle();
        updateActiveNavItem();
    });
    
    // Open modal handler
    uiMediator.on('OPEN_MODAL', (data) => {
        if (data.action === 'add') {
            openAddModal(data.type);
        } else if (data.action === 'edit') {
            openEditModal(data.item);
        }
    });
    
    // Close modal handler - closes specific modal or item-modal by default
    uiMediator.on('CLOSE_MODAL', (data) => {
        if (data && data.modalId) {
            closeModal(data.modalId);
        } else {
            closeModal('item-modal');
        }
    });
    
    // Refresh vault handler
    uiMediator.on('REFRESH_VAULT', async () => {
        await loadVaultItems();
        renderVaultItems();
        checkForNotifications();
    });
    
    // Copy to clipboard handler
    uiMediator.on('COPY_TO_CLIPBOARD', (data) => {
        copyToClipboard(data.data, data.fieldName);
    });
    
    // Open password generator handler
    uiMediator.on('OPEN_GENERATOR', (data) => {
        app.passwordGeneratorCallback = data.callback;
        openPasswordGenerator();
    });
    
    // Update setting handler
    uiMediator.on('UPDATE_SETTING', (data) => {
        updateSetting(data.setting, data.value);
    });
    
    // Lock vault handler
    uiMediator.on('LOCK_VAULT', () => {
        lockVault();
    });
    
    // Unlock vault handler
    uiMediator.on('UNLOCK_VAULT', (data) => {
        unlockVault(data.password);
    });
}

/**
 * Sets up authentication event listeners
 */
function setupAuthEventListeners() {
    // Show register form
    document.getElementById('show-register').addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('register');
    });
    
    // Show login form
    document.getElementById('show-login').addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('login');
    });
    
    // Show recovery form
    document.getElementById('show-recovery').addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('recovery');
    });
    
    // Back to login from recovery
    document.getElementById('back-to-login').addEventListener('click', (e) => {
        e.preventDefault();
        switchAuthForm('login');
        resetRecoveryForm();
    });
    
    // Login form submission
    document.getElementById('login-form-element').addEventListener('submit', handleLogin);
    
    // Register form submission
    document.getElementById('register-form-element').addEventListener('submit', handleRegister);
    
    // Password strength checking during registration
    document.getElementById('register-password').addEventListener('input', updatePasswordStrength);
    
    // Recovery process
    document.getElementById('verify-email-btn').addEventListener('click', handleVerifyEmail);
    document.getElementById('verify-questions-btn').addEventListener('click', handleVerifyQuestions);
    document.getElementById('recovery-form-element').addEventListener('submit', handleResetPassword);
    
    // Unlock form
    document.getElementById('unlock-form').addEventListener('submit', handleUnlock);
    
    // Toggle password visibility
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function() {
            const targetId = this.dataset.target;
            const input = document.getElementById(targetId);
            const icon = this.querySelector('i');
            
            if (input.type === 'password') {
                input.type = 'text';
                icon.classList.replace('fa-eye', 'fa-eye-slash');
            } else {
                input.type = 'password';
                icon.classList.replace('fa-eye-slash', 'fa-eye');
            }
        });
    });
    
    // Logout button
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
}

/**
 * Sets up vault event listeners
 */
function setupVaultEventListeners() {
    // Navigation items
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', function() {
            const type = this.dataset.type;
            uiMediator.filterVaultItems(type);
        });
    });
    
    // Add item button
    document.getElementById('add-item-btn').addEventListener('click', () => {
        const type = app.currentFilter === 'all' ? 'login' : app.currentFilter;
        uiMediator.openAddItemModal(type);
    });
    
    // Password generator button in sidebar
    document.getElementById('password-generator-btn').addEventListener('click', () => {
        app.passwordGeneratorCallback = null;
        openPasswordGenerator();
    });
}

/**
 * Sets up modal event listeners
 */
function setupModalEventListeners() {
    // Close modal buttons - close only the parent modal
    document.querySelectorAll('.modal-close, .modal-cancel').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const modal = btn.closest('.modal');
            if (modal) {
                closeModal(modal.id);
            }
        });
    });
    
    // Close modal on backdrop click - close only the clicked modal
    document.querySelectorAll('.modal').forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                closeModal(modal.id);
            }
        });
    });
    
    // Item type change
    document.getElementById('item-type').addEventListener('change', function() {
        showTypeFields(this.value);
    });
    
    // Save item button
    document.getElementById('save-item-btn').addEventListener('click', saveItem);
    
    // Delete item button
    document.getElementById('delete-item-btn').addEventListener('click', deleteItem);
    
    // Generate password button in modal
    document.querySelector('.generate-password-btn')?.addEventListener('click', () => {
        app.passwordGeneratorCallback = (password) => {
            document.getElementById('login-item-password').value = password;
        };
        openPasswordGenerator();
    });
    
    // Format card number input
    document.getElementById('card-number').addEventListener('input', function() {
        this.value = ValidationUtil.formatCardNumber(this.value);
    });
    
    // Format expiry input
    document.getElementById('card-expiry').addEventListener('input', function() {
        this.value = ValidationUtil.formatExpiry(this.value);
    });
}

/**
 * Sets up password generator event listeners
 */
function setupPasswordGeneratorListeners() {
    // Length slider
    document.getElementById('password-length').addEventListener('input', function() {
        document.getElementById('length-value').textContent = this.value;
        generatePassword();
    });
    
    // Checkboxes
    ['include-uppercase', 'include-lowercase', 'include-numbers', 'include-symbols'].forEach(id => {
        document.getElementById(id).addEventListener('change', generatePassword);
    });
    
    // Copy generated password
    document.getElementById('copy-generated-btn').addEventListener('click', () => {
        const password = document.getElementById('generated-password').value;
        copyToClipboard(password, 'Generated password');
    });
    
    // Regenerate password
    document.getElementById('regenerate-btn').addEventListener('click', generatePassword);
    
    // Use password button
    document.getElementById('use-password-btn').addEventListener('click', () => {
        const password = document.getElementById('generated-password').value;
        if (app.passwordGeneratorCallback) {
            app.passwordGeneratorCallback(password);
            closeModal('generator-modal');  // Only close generator modal
            uiMediator.showToast('Password applied', 'success');
        }
    });
}

/**
 * Sets up settings event listeners
 */
function setupSettingsListeners() {
    // Auto-lock time
    document.getElementById('auto-lock-time').addEventListener('change', function() {
        const minutes = parseInt(this.value, 10);
        if (minutes >= 1 && minutes <= 60) {
            SessionManager.getInstance().setAutoLockMinutes(minutes);
            saveSetting('autoLockMinutes', minutes);
            uiMediator.showToast(`Auto-lock set to ${minutes} minutes`, 'success');
        }
    });
    
    // Clipboard clear time
    document.getElementById('clipboard-clear-time').addEventListener('change', function() {
        const minutes = parseInt(this.value, 10);
        if (minutes >= 1 && minutes <= 10) {
            app.clipboardClearMinutes = minutes;
            saveSetting('clipboardClearMinutes', minutes);
            uiMediator.showToast(`Clipboard clear set to ${minutes} minutes`, 'success');
        }
    });
}

/**
 * Sets up activity tracking for auto-lock
 */
function setupActivityTracking() {
    const activityEvents = ['mousedown', 'keydown', 'scroll', 'touchstart'];
    
    activityEvents.forEach(event => {
        document.addEventListener(event, () => {
            if (SessionManager.getInstance().isLoggedIn()) {
                SessionManager.getInstance().recordActivity();
            }
        });
    });
}

/**
 * Switches between auth forms
 */
function switchAuthForm(formType) {
    document.querySelectorAll('.auth-form').forEach(form => {
        form.classList.remove('active');
    });
    document.getElementById(`${formType}-form`).classList.add('active');
}

/**
 * Handles login form submission
 */
async function handleLogin(e) {
    e.preventDefault();
    
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    
    if (!ValidationUtil.isValidEmail(email)) {
        uiMediator.showToast('Please enter a valid email address', 'error');
        return;
    }
    
    try {
        // Hash password before sending
        const hashedPassword = EncryptionUtil.hashPassword(password);
        
        // Call API to login
        const response = await ApiUtil.login(email, hashedPassword);
        
        // Create session using Singleton pattern
        const user = {
            id: response.user.id,
            email: response.user.email,
            masterPasswordHash: hashedPassword
        };
        
        SessionManager.getInstance().login(user);
        
        // Load settings
        loadUserSettings(response.settings);
        
        // Switch to vault view
        await showVaultView();
        
        uiMediator.showToast('Welcome back!', 'success');
        
    } catch (error) {
        console.error('Login error:', error);
        uiMediator.showToast(error.message || 'Login failed', 'error');
    }
}

/**
 * Handles registration form submission
 */
async function handleRegister(e) {
    e.preventDefault();
    
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;
    const q1 = document.getElementById('security-q1').value.trim();
    const q2 = document.getElementById('security-q2').value.trim();
    const q3 = document.getElementById('security-q3').value.trim();
    
    // Validation
    if (!ValidationUtil.isValidEmail(email)) {
        uiMediator.showToast('Please enter a valid email address', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        uiMediator.showToast('Passwords do not match', 'error');
        return;
    }
    
    const strengthCheck = ValidationUtil.checkPasswordStrength(password);
    if (strengthCheck.level === 'weak') {
        uiMediator.showToast('Please choose a stronger password', 'error');
        return;
    }
    
    if (!q1 || !q2 || !q3) {
        uiMediator.showToast('Please answer all security questions', 'error');
        return;
    }
    
    try {
        // Create user object with hashed password
        const userData = {
            email: email,
            masterPasswordHash: EncryptionUtil.hashPassword(password),
            securityQuestions: {
                q1: q1,
                q2: q2,
                q3: q3
            }
        };
        
        // Call API to register
        await ApiUtil.register(userData);
        
        uiMediator.showToast('Account created successfully! Please login.', 'success');
        
        // Clear form and switch to login
        document.getElementById('register-form-element').reset();
        document.getElementById('password-strength').querySelector('.strength-fill').className = 'strength-fill';
        document.getElementById('password-strength').querySelector('.strength-text').textContent = '';
        document.getElementById('password-warning').classList.remove('show');
        
        switchAuthForm('login');
        
    } catch (error) {
        console.error('Registration error:', error);
        uiMediator.showToast(error.message || 'Registration failed', 'error');
    }
}

/**
 * Updates password strength indicator
 */
function updatePasswordStrength() {
    const password = document.getElementById('register-password').value;
    const strengthResult = ValidationUtil.checkPasswordStrength(password);
    
    const fillElement = document.querySelector('#password-strength .strength-fill');
    const textElement = document.querySelector('#password-strength .strength-text');
    const warningElement = document.getElementById('password-warning');
    
    // Update strength bar
    fillElement.className = 'strength-fill ' + strengthResult.level;
    
    // Update strength text
    const levelTexts = {
        weak: 'Weak',
        fair: 'Fair',
        good: 'Good',
        strong: 'Strong'
    };
    textElement.textContent = levelTexts[strengthResult.level];
    
    // Show/hide warning - Using Observer pattern concept
    if (strengthResult.isWeak && password.length > 0) {
        warningElement.innerHTML = '<i class="fas fa-exclamation-triangle"></i> ' + 
            ValidationUtil.getPasswordWarning(password);
        warningElement.classList.add('show');
    } else {
        warningElement.classList.remove('show');
    }
}

/**
 * Handles email verification in recovery process
 */
async function handleVerifyEmail() {
    const email = document.getElementById('recovery-email').value.trim();
    
    if (!ValidationUtil.isValidEmail(email)) {
        uiMediator.showToast('Please enter a valid email address', 'error');
        return;
    }
    
    try {
        await ApiUtil.verifyEmail(email);
        
        // Store email for later steps
        app.recoveryEmail = email;
        
        // Show security questions - using Chain of Responsibility pattern
        document.getElementById('recovery-questions').style.display = 'block';
        document.getElementById('verify-email-btn').style.display = 'none';
        document.getElementById('verify-questions-btn').style.display = 'block';
        document.getElementById('recovery-email').disabled = true;
        
        uiMediator.showToast('Please answer your security questions', 'info');
        
    } catch (error) {
        console.error('Email verification error:', error);
        uiMediator.showToast(error.message || 'Verification failed', 'error');
    }
}

/**
 * Handles security questions verification using Chain of Responsibility
 */
async function handleVerifyQuestions() {
    const email = app.recoveryEmail;
    
    if (!email) {
        uiMediator.showToast('Please verify your email first', 'error');
        return;
    }
    
    try {
        // Get stored answers from API
        const response = await ApiUtil.getSecurityAnswers(email);
        
        // Get user answers
        const answers = {
            q1: document.getElementById('recovery-q1').value.trim(),
            q2: document.getElementById('recovery-q2').value.trim(),
            q3: document.getElementById('recovery-q3').value.trim()
        };
        
        // Use Chain of Responsibility pattern to verify locally
        const result = recoveryChain.verify(answers, response.storedAnswers);
        
        if (result.success) {
            // All questions verified - show new password field
            document.getElementById('recovery-questions').style.display = 'none';
            document.getElementById('verify-questions-btn').style.display = 'none';
            document.getElementById('new-password-section').style.display = 'block';
            document.getElementById('reset-password-btn').style.display = 'block';
            
            uiMediator.showToast('Security questions verified! Set your new password.', 'success');
        } else {
            uiMediator.showToast(result.message, 'error');
        }
        
    } catch (error) {
        console.error('Question verification error:', error);
        uiMediator.showToast(error.message || 'Verification failed', 'error');
    }
}

/**
 * Handles password reset
 */
async function handleResetPassword(e) {
    e.preventDefault();
    
    const email = app.recoveryEmail;
    const newPassword = document.getElementById('new-master-password').value;
    
    if (!email) {
        uiMediator.showToast('Please start the recovery process again', 'error');
        return;
    }
    
    if (!newPassword) {
        uiMediator.showToast('Please enter a new password', 'error');
        return;
    }
    
    const strengthCheck = ValidationUtil.checkPasswordStrength(newPassword);
    if (strengthCheck.level === 'weak') {
        uiMediator.showToast('Please choose a stronger password', 'error');
        return;
    }
    
    try {
        const newPasswordHash = EncryptionUtil.hashPassword(newPassword);
        await ApiUtil.resetPassword(email, newPasswordHash);
        
        uiMediator.showToast('Password reset successful! Please login.', 'success');
        
        // Reset form and switch to login
        resetRecoveryForm();
        switchAuthForm('login');
        
    } catch (error) {
        console.error('Password reset error:', error);
        uiMediator.showToast(error.message || 'Password reset failed', 'error');
    }
}

/**
 * Resets the recovery form to initial state
 */
function resetRecoveryForm() {
    document.getElementById('recovery-form-element').reset();
    document.getElementById('recovery-email').disabled = false;
    document.getElementById('recovery-questions').style.display = 'none';
    document.getElementById('new-password-section').style.display = 'none';
    document.getElementById('verify-email-btn').style.display = 'block';
    document.getElementById('verify-questions-btn').style.display = 'none';
    document.getElementById('reset-password-btn').style.display = 'none';
    app.recoveryEmail = null;
}

/**
 * Handles unlock form submission
 */
function handleUnlock(e) {
    e.preventDefault();
    
    const password = document.getElementById('unlock-password').value;
    
    if (SessionManager.getInstance().unlock(password)) {
        document.getElementById('unlock-password').value = '';
        showVaultView();
        uiMediator.showToast('Vault unlocked', 'success');
    } else {
        uiMediator.showToast('Incorrect master password', 'error');
    }
}

/**
 * Handles logout
 */
async function handleLogout() {
    try {
        // Call API to logout
        await ApiUtil.logout();
    } catch (e) {
        // Continue with local logout even if API fails
    }
    
    // Use Singleton to logout
    SessionManager.getInstance().logout();
    
    // Reset data proxy (mask all data)
    sensitiveDataHandler.maskAll();
    
    // Clear vault cache
    app.vaultCache = [];
    
    // Clear notification observer
    if (uiNotificationObserver) {
        uiNotificationObserver.clearAll();
    }
    
    // Switch to auth view
    uiMediator.navigateTo('auth');
    
    // Clear login form
    document.getElementById('login-form-element').reset();
    
    uiMediator.showToast('Logged out successfully', 'success');
}

/**
 * Handles session lock (from auto-lock timer)
 */
function handleSessionLock() {
    SessionManager.getInstance().lock();
    sensitiveDataHandler.maskAll();
    
    // Switch to lock screen
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('lock-screen').classList.add('active');
    
    uiMediator.showToast('Vault locked due to inactivity', 'info');
}

/**
 * Locks the vault manually
 */
function lockVault() {
    handleSessionLock();
}

/**
 * Unlocks the vault
 */
function unlockVault(password) {
    if (SessionManager.getInstance().unlock(password)) {
        showVaultView();
        uiMediator.showToast('Vault unlocked', 'success');
    } else {
        uiMediator.showToast('Incorrect master password', 'error');
    }
}

/**
 * Checks for existing session on page load
 */
function checkExistingSession() {
    const token = ApiUtil.getToken();
    const user = ApiUtil.getCurrentUser();
    
    if (token && user) {
        // User has a valid token - attempt to restore session
        const sessionUser = {
            id: user.id,
            email: user.email
        };
        
        SessionManager.getInstance().login(sessionUser);
        SessionManager.getInstance().lock();
        
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.getElementById('lock-screen').classList.add('active');
    }
}

/**
 * Shows the vault view and initializes components
 */
async function showVaultView() {
    const user = SessionManager.getInstance().getCurrentUser();
    
    if (!user) {
        uiMediator.navigateTo('auth');
        return;
    }
    
    // Update UI with user info
    document.getElementById('user-email').textContent = user.email;
    
    // Initialize notification observer (Observer pattern)
    const notificationsArea = document.getElementById('notifications-area');
    if (!uiNotificationObserver) {
        uiNotificationObserver = new UINotificationObserver(notificationsArea);
        notificationSubject.subscribe(uiNotificationObserver);
    }
    uiNotificationObserver.clearAll();
    
    // Navigate to vault
    uiMediator.navigateTo('vault');
    
    // Load vault items from API
    await loadVaultItems();
    
    // Render vault items
    renderVaultItems();
    
    // Check for notifications (expiring items, weak passwords)
    checkForNotifications();
}

/**
 * Loads vault items from API
 */
async function loadVaultItems() {
    try {
        const items = await ApiUtil.getVaultItems();
        app.vaultCache = items;
    } catch (error) {
        console.error('Error loading vault items:', error);
        app.vaultCache = [];
    }
}

/**
 * Loads user settings from response or API
 */
function loadUserSettings(settings) {
    if (!settings) return;
    
    // Apply auto-lock setting
    SessionManager.getInstance().setAutoLockMinutes(settings.autoLockMinutes);
    document.getElementById('auto-lock-time').value = settings.autoLockMinutes;
    
    // Apply clipboard clear setting
    app.clipboardClearMinutes = settings.clipboardClearMinutes;
    document.getElementById('clipboard-clear-time').value = settings.clipboardClearMinutes;
}

/**
 * Saves a single setting
 */
async function saveSetting(key, value) {
    try {
        const settings = {
            autoLockMinutes: parseInt(document.getElementById('auto-lock-time').value, 10),
            clipboardClearMinutes: parseInt(document.getElementById('clipboard-clear-time').value, 10)
        };
        
        await ApiUtil.updateSettings(settings);
    } catch (error) {
        console.error('Error saving setting:', error);
    }
}

/**
 * Renders vault items based on current filter
 */
function renderVaultItems() {
    const container = document.getElementById('vault-items');
    
    // Filter items
    const filteredItems = app.currentFilter === 'all' 
        ? app.vaultCache 
        : app.vaultCache.filter(item => item.type === app.currentFilter);
    
    if (filteredItems.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-folder-open"></i>
                <h3>No items found</h3>
                <p>Click "Add Item" to create your first entry</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filteredItems.map(item => renderVaultItem(item)).join('');
    
    // Add click handlers for items
    container.querySelectorAll('.vault-item').forEach(el => {
        el.addEventListener('click', (e) => {
            // Don't open edit if clicking on action buttons
            if (e.target.closest('.vault-field-actions')) return;
            
            const itemId = parseInt(el.dataset.id, 10);
            const item = app.vaultCache.find(i => i.id === itemId);
            if (item) {
                uiMediator.openEditItemModal(item);
            }
        });
    });
    
    // Add handlers for field actions (copy, toggle mask)
    setupFieldActionHandlers();
}

/**
 * Renders a single vault item card
 */
function renderVaultItem(item) {
    // Create proxy for masking (Proxy pattern)
    const proxy = createDataProxy(item, sensitiveDataHandler);
    
    const icons = {
        login: 'fa-key',
        creditcard: 'fa-credit-card',
        identity: 'fa-id-card',
        securenote: 'fa-sticky-note'
    };
    
    let fieldsHtml = '';
    
    switch (item.type) {
        case 'login':
            fieldsHtml = `
                ${renderField(proxy, 'username', 'username', 'Username')}
                ${renderField(proxy, 'password', 'password', 'Password')}
                ${item.url ? renderField(proxy, 'url', 'url', 'URL', false) : ''}
            `;
            break;
            
        case 'creditcard':
            fieldsHtml = `
                ${renderField(proxy, 'cardNumber', 'cardNumber', 'Card Number')}
                ${renderField(proxy, 'cvv', 'cvv', 'CVV')}
                ${item.expiry ? `<div class="vault-field"><span class="vault-field-label">Expires</span><span>${item.expiry}</span></div>` : ''}
            `;
            break;
            
        case 'identity':
            fieldsHtml = `
                ${item.firstName || item.lastName ? `<div class="vault-field"><span class="vault-field-label">Name</span><span>${item.firstName || ''} ${item.lastName || ''}</span></div>` : ''}
                ${item.ssn ? renderField(proxy, 'ssn', 'ssn', 'SSN') : ''}
                ${item.passportNumber ? renderField(proxy, 'passportNumber', 'passportNumber', 'Passport') : ''}
                ${item.licenseNumber ? renderField(proxy, 'licenseNumber', 'licenseNumber', 'License') : ''}
            `;
            break;
            
        case 'securenote':
            const contentPreview = item.content ? item.content.substring(0, 50) + (item.content.length > 50 ? '...' : '') : 'No content';
            fieldsHtml = `<div class="vault-field"><span class="vault-field-label">Note</span><span>${ValidationUtil.sanitize(contentPreview)}</span></div>`;
            break;
    }
    
    return `
        <div class="vault-item" data-id="${item.id}">
            <div class="vault-item-header">
                <div class="vault-item-icon ${item.type}">
                    <i class="fas ${icons[item.type]}"></i>
                </div>
                <div>
                    <div class="vault-item-title">${ValidationUtil.sanitize(item.name)}</div>
                    <div class="vault-item-subtitle">${item.type.charAt(0).toUpperCase() + item.type.slice(1)}</div>
                </div>
            </div>
            <div class="vault-item-fields">
                ${fieldsHtml}
            </div>
        </div>
    `;
}

/**
 * Renders a single field with mask/unmask and copy functionality
 */
function renderField(proxy, fieldName, fieldType, label, isSensitive = true) {
    const value = proxy.getField(fieldName, fieldType);
    const isUnmasked = proxy.isFieldUnmasked(fieldName);
    const actualValue = proxy.getActualValue(fieldName);
    
    if (!actualValue) return '';
    
    const eyeIcon = isUnmasked ? 'fa-eye-slash' : 'fa-eye';
    
    return `
        <div class="vault-field">
            <span class="vault-field-label">${label}</span>
            <div class="vault-field-value">
                <span>${ValidationUtil.sanitize(value)}</span>
                <div class="vault-field-actions">
                    ${isSensitive ? `
                        <button class="toggle-mask-btn" data-item-id="${proxy.item.id}" data-field="${fieldName}" data-type="${fieldType}" title="Toggle visibility">
                            <i class="fas ${eyeIcon}"></i>
                        </button>
                    ` : ''}
                    <button class="copy-btn" data-value="${actualValue}" data-label="${label}" title="Copy">
                        <i class="fas fa-copy"></i>
                    </button>
                </div>
            </div>
        </div>
    `;
}

/**
 * Sets up event handlers for field actions
 */
function setupFieldActionHandlers() {
    // Toggle mask buttons
    document.querySelectorAll('.toggle-mask-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const itemId = btn.dataset.itemId;
            const fieldName = btn.dataset.field;
            
            // Toggle using proxy pattern
            const fieldId = `${itemId}-${fieldName}`;
            sensitiveDataHandler.toggleMask(fieldId);
            
            // Re-render vault items to reflect change
            renderVaultItems();
        });
    });
    
    // Copy buttons
    document.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const value = btn.dataset.value;
            const label = btn.dataset.label;
            copyToClipboard(value, label);
        });
    });
}

/**
 * Copies data to clipboard with auto-clear
 */
function copyToClipboard(data, fieldName) {
    navigator.clipboard.writeText(data).then(() => {
        uiMediator.showToast(`${fieldName} copied to clipboard`, 'success');
        
        // Clear previous timeout
        if (app.clipboardTimeout) {
            clearTimeout(app.clipboardTimeout);
        }
        
        // Set timeout to clear clipboard
        app.clipboardTimeout = setTimeout(() => {
            navigator.clipboard.writeText('').then(() => {
                console.log('Clipboard cleared after', app.clipboardClearMinutes, 'minutes');
            });
        }, app.clipboardClearMinutes * 60 * 1000);
        
    }).catch(() => {
        uiMediator.showToast('Failed to copy to clipboard', 'error');
    });
}

/**
 * Updates vault title based on filter
 */
function updateVaultTitle() {
    const titles = {
        all: 'All Items',
        login: 'Logins',
        creditcard: 'Credit Cards',
        identity: 'Identity',
        securenote: 'Secure Notes'
    };
    
    document.getElementById('vault-title').textContent = titles[app.currentFilter] || 'All Items';
}

/**
 * Updates active navigation item
 */
function updateActiveNavItem() {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.dataset.type === app.currentFilter) {
            item.classList.add('active');
        }
    });
}

/**
 * Opens modal for adding new item
 */
function openAddModal(type = 'login') {
    app.currentEditItem = null;
    
    // Reset form
    document.getElementById('item-name').value = '';
    document.getElementById('item-type').value = type;
    document.getElementById('item-type').disabled = false;
    
    // Clear all fields
    clearAllTypeFields();
    
    // Show correct type fields
    showTypeFields(type);
    
    // Update modal title and buttons
    document.getElementById('modal-title').textContent = 'Add Item';
    document.getElementById('delete-item-btn').style.display = 'none';
    
    // Show use password button if callback exists
    document.getElementById('use-password-btn').style.display = 'none';
    
    // Open modal
    document.getElementById('item-modal').classList.add('active');
}

/**
 * Opens modal for editing existing item
 */
function openEditModal(item) {
    app.currentEditItem = item;
    
    // Populate form
    document.getElementById('item-name').value = item.name;
    document.getElementById('item-type').value = item.type;
    document.getElementById('item-type').disabled = true;
    
    // Clear and show type fields
    clearAllTypeFields();
    showTypeFields(item.type);
    
    // Populate type-specific fields
    switch (item.type) {
        case 'login':
            document.getElementById('login-username').value = item.username || '';
            document.getElementById('login-item-password').value = item.password || '';
            document.getElementById('login-url').value = item.url || '';
            break;
            
        case 'creditcard':
            document.getElementById('card-holder').value = item.cardHolder || '';
            document.getElementById('card-number').value = item.cardNumber || '';
            document.getElementById('card-expiry').value = item.expiry || '';
            document.getElementById('card-cvv').value = item.cvv || '';
            break;
            
        case 'identity':
            document.getElementById('identity-firstname').value = item.firstName || '';
            document.getElementById('identity-lastname').value = item.lastName || '';
            document.getElementById('identity-ssn').value = item.ssn || '';
            document.getElementById('identity-passport').value = item.passportNumber || '';
            document.getElementById('identity-passport-expiry').value = item.passportExpiry || '';
            document.getElementById('identity-license').value = item.licenseNumber || '';
            document.getElementById('identity-license-expiry').value = item.licenseExpiry || '';
            break;
            
        case 'securenote':
            document.getElementById('note-content').value = item.content || '';
            break;
    }
    
    // Update modal title and buttons
    document.getElementById('modal-title').textContent = 'Edit Item';
    document.getElementById('delete-item-btn').style.display = 'block';
    
    // Open modal
    document.getElementById('item-modal').classList.add('active');
}

/**
 * Shows fields for selected item type
 */
function showTypeFields(type) {
    document.querySelectorAll('.type-fields').forEach(el => {
        el.style.display = 'none';
    });
    
    const fieldsEl = document.getElementById(`${type}-fields`);
    if (fieldsEl) {
        fieldsEl.style.display = 'block';
    }
}

/**
 * Clears all type-specific input fields
 */
function clearAllTypeFields() {
    // Login fields
    document.getElementById('login-username').value = '';
    document.getElementById('login-item-password').value = '';
    document.getElementById('login-url').value = '';
    
    // Credit card fields
    document.getElementById('card-holder').value = '';
    document.getElementById('card-number').value = '';
    document.getElementById('card-expiry').value = '';
    document.getElementById('card-cvv').value = '';
    
    // Identity fields
    document.getElementById('identity-firstname').value = '';
    document.getElementById('identity-lastname').value = '';
    document.getElementById('identity-ssn').value = '';
    document.getElementById('identity-passport').value = '';
    document.getElementById('identity-passport-expiry').value = '';
    document.getElementById('identity-license').value = '';
    document.getElementById('identity-license-expiry').value = '';
    
    // Secure note fields
    document.getElementById('note-content').value = '';
}

/**
 * Saves item (create or update)
 */
async function saveItem() {
    const name = document.getElementById('item-name').value.trim();
    const type = document.getElementById('item-type').value;
    
    if (!name) {
        uiMediator.showToast('Please enter a name for this item', 'error');
        return;
    }
    
    // Build item object
    const item = {
        name: name,
        type: type
    };
    
    // Add type-specific fields
    switch (type) {
        case 'login':
            item.username = document.getElementById('login-username').value;
            item.password = document.getElementById('login-item-password').value;
            item.url = document.getElementById('login-url').value;
            break;
            
        case 'creditcard':
            item.cardHolder = document.getElementById('card-holder').value;
            item.cardNumber = document.getElementById('card-number').value.replace(/\s/g, '');
            item.cardExpiry = document.getElementById('card-expiry').value;
            item.cardCvv = document.getElementById('card-cvv').value;
            break;
            
        case 'identity':
            item.firstName = document.getElementById('identity-firstname').value;
            item.lastName = document.getElementById('identity-lastname').value;
            item.ssn = document.getElementById('identity-ssn').value;
            item.passportNumber = document.getElementById('identity-passport').value;
            item.passportExpiry = document.getElementById('identity-passport-expiry').value;
            item.licenseNumber = document.getElementById('identity-license').value;
            item.licenseExpiry = document.getElementById('identity-license-expiry').value;
            break;
            
        case 'securenote':
            item.content = document.getElementById('note-content').value;
            break;
    }
    
    try {
        if (app.currentEditItem) {
            // Update existing item
            await ApiUtil.updateVaultItem(app.currentEditItem.id, item);
            uiMediator.showToast('Item updated successfully', 'success');
        } else {
            // Create new item
            await ApiUtil.createVaultItem(item);
            uiMediator.showToast('Item created successfully', 'success');
        }
        
        // Close modal and refresh
        closeModal('item-modal');
        
        // Reload vault items
        await loadVaultItems();
        renderVaultItems();
        checkForNotifications();
        
    } catch (error) {
        console.error('Error saving item:', error);
        uiMediator.showToast(error.message || 'Failed to save item', 'error');
    }
}

/**
 * Deletes current item
 */
async function deleteItem() {
    if (!app.currentEditItem) return;
    
    if (confirm('Are you sure you want to delete this item?')) {
        try {
            await ApiUtil.deleteVaultItem(app.currentEditItem.id);
            uiMediator.showToast('Item deleted', 'success');
            
            closeModal('item-modal');
            
            // Reload vault items
            await loadVaultItems();
            renderVaultItems();
            checkForNotifications();
            
        } catch (error) {
            console.error('Error deleting item:', error);
            uiMediator.showToast(error.message || 'Failed to delete item', 'error');
        }
    }
}

/**
 * Closes a modal by ID
 */
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

/**
 * Opens password generator modal
 */
function openPasswordGenerator() {
    // Generate initial password
    generatePassword();
    
    // Show/hide use button based on callback
    document.getElementById('use-password-btn').style.display = 
        app.passwordGeneratorCallback ? 'block' : 'none';
    
    // Open modal
    document.getElementById('generator-modal').classList.add('active');
}

/**
 * Generates password using Builder pattern
 */
function generatePassword() {
    const options = {
        length: parseInt(document.getElementById('password-length').value, 10),
        uppercase: document.getElementById('include-uppercase').checked,
        lowercase: document.getElementById('include-lowercase').checked,
        numbers: document.getElementById('include-numbers').checked,
        symbols: document.getElementById('include-symbols').checked
    };
    
    // Use Builder pattern through director
    const password = passwordDirector.buildCustomPassword(options);
    
    document.getElementById('generated-password').value = password;
}

/**
 * Checks vault for notifications using Observer pattern
 */
function checkForNotifications() {
    // Clear existing notifications
    if (uiNotificationObserver) {
        uiNotificationObserver.clearAll();
    }
    
    // Check vault items for issues (uses Observer pattern)
    notificationSubject.checkVaultItems(app.vaultCache);
}