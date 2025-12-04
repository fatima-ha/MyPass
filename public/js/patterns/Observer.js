// observer pattern for notification system
// notifies users about weak passwords, expiring cards, passports, licenses, etc.

// subject that maintains observers and sends notifications
class NotificationSubject {
    constructor() {
        this.observers = [];
        console.log('[Observer] NotificationSubject created');
    }
    
    // adds an observer to the list
    subscribe(observer) {
        if (!this.observers.includes(observer)) {
            this.observers.push(observer);
            console.log('[Observer] Observer subscribed:', observer.constructor.name);
        }
    }
    
    // removes an observer from the list
    unsubscribe(observer) {
        const index = this.observers.indexOf(observer);
        if (index > -1) {
            this.observers.splice(index, 1);
            console.log('[Observer] Observer unsubscribed:', observer.constructor.name);
        }
    }
    
    // notifies all observers of an event
    notify(notification) {
        console.log('[Observer] Notifying observers:', notification.type);
        this.observers.forEach(observer => {
            observer.update(notification);
        });
    }
    
    // scans vault items for issues like weak passwords and expiring items
    checkVaultItems(vaultItems) {
        const notifications = [];
        const today = new Date();
        const warningDays = 30;
        
        vaultItems.forEach(item => {
            // check for weak passwords in login items
            if (item.type === 'login' && item.password) {
                const strength = this.checkPasswordStrength(item.password);
                if (strength === 'weak') {
                    notifications.push({
                        type: 'WEAK_PASSWORD',
                        itemId: item.id,
                        itemName: item.name,
                        message: `Weak password detected for "${item.name}". Consider updating it.`,
                        severity: 'warning'
                    });
                }
            }
            
            // check credit card expiration
            if (item.type === 'creditcard' && item.expiry) {
                const expiryDate = this.parseExpiryDate(item.expiry);
                if (expiryDate) {
                    const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                    
                    if (daysUntilExpiry < 0) {
                        notifications.push({
                            type: 'CREDIT_CARD_EXPIRED',
                            itemId: item.id,
                            itemName: item.name,
                            message: `Credit card "${item.name}" has expired.`,
                            severity: 'danger'
                        });
                    } else if (daysUntilExpiry <= warningDays) {
                        notifications.push({
                            type: 'CREDIT_CARD_EXPIRING',
                            itemId: item.id,
                            itemName: item.name,
                            message: `Credit card "${item.name}" expires in ${daysUntilExpiry} days.`,
                            severity: 'warning'
                        });
                    }
                }
            }
            
            // check passport expiration
            if (item.type === 'identity' && item.passportExpiry) {
                const expiryDate = new Date(item.passportExpiry);
                const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                
                if (daysUntilExpiry < 0) {
                    notifications.push({
                        type: 'PASSPORT_EXPIRED',
                        itemId: item.id,
                        itemName: item.name,
                        message: `Passport for "${item.name}" has expired.`,
                        severity: 'danger'
                    });
                } else if (daysUntilExpiry <= warningDays) {
                    notifications.push({
                        type: 'PASSPORT_EXPIRING',
                        itemId: item.id,
                        itemName: item.name,
                        message: `Passport for "${item.name}" expires in ${daysUntilExpiry} days.`,
                        severity: 'warning'
                    });
                }
            }
            
            // check license expiration
            if (item.type === 'identity' && item.licenseExpiry) {
                const expiryDate = new Date(item.licenseExpiry);
                const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                
                if (daysUntilExpiry < 0) {
                    notifications.push({
                        type: 'LICENSE_EXPIRED',
                        itemId: item.id,
                        itemName: item.name,
                        message: `License for "${item.name}" has expired.`,
                        severity: 'danger'
                    });
                } else if (daysUntilExpiry <= warningDays) {
                    notifications.push({
                        type: 'LICENSE_EXPIRING',
                        itemId: item.id,
                        itemName: item.name,
                        message: `License for "${item.name}" expires in ${daysUntilExpiry} days.`,
                        severity: 'warning'
                    });
                }
            }
        });
        
        // notify observers of all found issues
        notifications.forEach(notification => {
            this.notify(notification);
        });
        
        return notifications;
    }
    
    // checks password strength and returns weak/fair/good/strong
    checkPasswordStrength(password) {
        let score = 0;
        
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[a-z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;
        
        if (score <= 2) return 'weak';
        if (score <= 3) return 'fair';
        if (score <= 4) return 'good';
        return 'strong';
    }
    
    // parses credit card expiry date from MM/YY format
    parseExpiryDate(expiry) {
        const parts = expiry.split('/');
        if (parts.length !== 2) return null;
        
        const month = parseInt(parts[0], 10);
        let year = parseInt(parts[1], 10);
        
        // convert 2-digit year to 4-digit
        if (year < 100) {
            year += 2000;
        }
        
        // return last day of expiry month
        return new Date(year, month, 0);
    }
}

// abstract observer interface
class NotificationObserver {
    update(notification) {
        throw new Error('Observer update() method must be implemented');
    }
}

// concrete observer that updates the ui with notifications
class UINotificationObserver extends NotificationObserver {
    constructor(containerElement) {
        super();
        this.container = containerElement;
        this.displayedNotifications = new Set();
        console.log('[Observer] UINotificationObserver created');
    }
    
    // displays the notification in the ui
    update(notification) {
        // prevent duplicate notifications
        const notificationKey = `${notification.type}-${notification.itemId}`;
        if (this.displayedNotifications.has(notificationKey)) {
            return;
        }
        this.displayedNotifications.add(notificationKey);
        
        // create notification element
        const notificationEl = document.createElement('div');
        notificationEl.className = `notification ${notification.severity}`;
        notificationEl.dataset.key = notificationKey;
        
        // pick icon based on type
        let icon = 'fa-exclamation-circle';
        if (notification.type.includes('PASSWORD')) {
            icon = 'fa-key';
        } else if (notification.type.includes('CREDIT_CARD')) {
            icon = 'fa-credit-card';
        } else if (notification.type.includes('PASSPORT')) {
            icon = 'fa-passport';
        } else if (notification.type.includes('LICENSE')) {
            icon = 'fa-id-card';
        }
        
        notificationEl.innerHTML = `
            <i class="fas ${icon}"></i>
            <span>${notification.message}</span>
            <button class="notification-close" onclick="this.parentElement.remove()">
                <i class="fas fa-times"></i>
            </button>
        `;
        
        this.container.appendChild(notificationEl);
        console.log('[Observer] UI notification displayed:', notification.type);
    }
    
    // clears all notifications
    clearAll() {
        this.container.innerHTML = '';
        this.displayedNotifications.clear();
    }
}

// global notification system instance
const notificationSubject = new NotificationSubject();