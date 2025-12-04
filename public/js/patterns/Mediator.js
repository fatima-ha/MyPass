// mediator pattern for ui component communication
// components talk through this central hub instead of referencing each other directly

// central mediator that handles all ui communication
class UIMediator {
    constructor() {
        this.components = {};
        this.listeners = {};
        console.log('[Mediator] UIMediator created');
    }
    
    // registers a component with the mediator
    registerComponent(name, component) {
        this.components[name] = component;
        console.log('[Mediator] Component registered:', name);
    }
    
    // removes a component
    unregisterComponent(name) {
        delete this.components[name];
        console.log('[Mediator] Component unregistered:', name);
    }
    
    // gets a registered component by name
    getComponent(name) {
        return this.components[name];
    }
    
    // subscribe to a message type
    on(messageType, callback) {
        if (!this.listeners[messageType]) {
            this.listeners[messageType] = [];
        }
        this.listeners[messageType].push(callback);
    }
    
    // unsubscribe from a message type
    off(messageType, callback) {
        if (this.listeners[messageType]) {
            this.listeners[messageType] = this.listeners[messageType].filter(
                cb => cb !== callback
            );
        }
    }
    
    // sends a message to all listeners of that type
    send(messageType, data = {}) {
        console.log('[Mediator] Message sent:', messageType, data);
        
        if (this.listeners[messageType]) {
            this.listeners[messageType].forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error('[Mediator] Error in listener:', error);
                }
            });
        }
    }
    
    // switches between views
    navigateTo(viewName) {
        this.send('NAVIGATE', { view: viewName });
    }
    
    // filters vault items by type
    filterVaultItems(itemType) {
        this.send('FILTER_ITEMS', { type: itemType });
    }
    
    // opens add item modal
    openAddItemModal(itemType = 'login') {
        this.send('OPEN_MODAL', { action: 'add', type: itemType });
    }
    
    // opens edit modal for an item
    openEditItemModal(item) {
        this.send('OPEN_MODAL', { action: 'edit', item: item });
    }
    
    // closes any open modal
    closeModal() {
        this.send('CLOSE_MODAL', {});
    }
    
    // refreshes vault display
    refreshVault() {
        this.send('REFRESH_VAULT', {});
    }
    
    // shows a toast notification
    showToast(message, type = 'info') {
        this.send('SHOW_TOAST', { message, type });
    }
    
    // copies data to clipboard
    copyToClipboard(data, fieldName) {
        this.send('COPY_TO_CLIPBOARD', { data, fieldName });
    }
    
    // opens password generator
    openPasswordGenerator(callback = null) {
        this.send('OPEN_GENERATOR', { callback });
    }
    
    // updates a setting
    updateSetting(setting, value) {
        this.send('UPDATE_SETTING', { setting, value });
    }
    
    // records user activity for auto-lock timer
    recordUserActivity() {
        this.send('USER_ACTIVITY', {});
    }
    
    // locks the vault
    lockVault() {
        this.send('LOCK_VAULT', {});
    }
    
    // unlocks the vault with password
    unlockVault(password) {
        this.send('UNLOCK_VAULT', { password });
    }
    
    // handles password recovery steps
    passwordRecovery(step, data) {
        this.send('PASSWORD_RECOVERY', { step, ...data });
    }
}

// global mediator instance
const uiMediator = new UIMediator();

// sets up default event handlers for common ui operations
function setupMediatorHandlers() {
    // navigation handler
    uiMediator.on('NAVIGATE', (data) => {
        const views = document.querySelectorAll('.view');
        views.forEach(view => view.classList.remove('active'));
        
        const targetView = document.getElementById(`${data.view}-view`);
        if (targetView) {
            targetView.classList.add('active');
        }
    });
    
    // toast notification handler
    uiMediator.on('SHOW_TOAST', (data) => {
        const toast = document.getElementById('toast');
        toast.textContent = data.message;
        toast.className = `toast show ${data.type}`;
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    });
    
    // user activity handler for session manager
    uiMediator.on('USER_ACTIVITY', () => {
        SessionManager.getInstance().recordActivity();
    });
    
    console.log('[Mediator] Default handlers setup complete');
}