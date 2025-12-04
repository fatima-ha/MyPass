// singleton pattern for session management
// ensures only one session manager exists throughout the app

const SessionManager = (function() {
    // private instance variable
    let instance = null;
    
    // creates the session manager instance
    function createInstance() {
        // private session data
        let currentUser = null;
        let isAuthenticated = false;
        let sessionStartTime = null;
        let lastActivityTime = null;
        let autoLockTimeout = null;
        let autoLockMinutes = 5;
        
        return {
            // logs in a user and starts a session
            login: function(user) {
                currentUser = user;
                isAuthenticated = true;
                sessionStartTime = new Date();
                lastActivityTime = new Date();
                this.startAutoLockTimer();
                console.log('[Singleton] Session started for user:', user.email);
                return true;
            },
            
            // ends the session and clears data
            logout: function() {
                console.log('[Singleton] Session ended for user:', currentUser?.email);
                currentUser = null;
                isAuthenticated = false;
                sessionStartTime = null;
                lastActivityTime = null;
                this.stopAutoLockTimer();
            },
            
            // checks if user is logged in
            isLoggedIn: function() {
                return isAuthenticated;
            },
            
            // returns current user object
            getCurrentUser: function() {
                return currentUser;
            },
            
            // updates current user data
            updateUser: function(user) {
                currentUser = user;
            },
            
            // resets the inactivity timer
            recordActivity: function() {
                lastActivityTime = new Date();
            },
            
            // sets how long before auto-lock kicks in
            setAutoLockMinutes: function(minutes) {
                autoLockMinutes = minutes;
                this.startAutoLockTimer();
            },
            
            // gets current auto-lock duration
            getAutoLockMinutes: function() {
                return autoLockMinutes;
            },
            
            // starts the auto-lock timer, checks every 10 seconds
            startAutoLockTimer: function() {
                this.stopAutoLockTimer();
                
                const self = this;
                autoLockTimeout = setInterval(function() {
                    if (!isAuthenticated) return;
                    
                    const now = new Date();
                    const inactiveTime = (now - lastActivityTime) / 1000 / 60;
                    
                    if (inactiveTime >= autoLockMinutes) {
                        console.log('[Singleton] Auto-lock triggered after', autoLockMinutes, 'minutes of inactivity');
                        window.dispatchEvent(new CustomEvent('sessionLocked'));
                    }
                }, 10000);
            },
            
            // stops the auto-lock timer
            stopAutoLockTimer: function() {
                if (autoLockTimeout) {
                    clearInterval(autoLockTimeout);
                    autoLockTimeout = null;
                }
            },
            
            // locks the session but keeps user data
            lock: function() {
                isAuthenticated = false;
                this.stopAutoLockTimer();
                console.log('[Singleton] Session locked');
            },
            
            // unlocks session if password matches
            unlock: function(password) {
                if (!currentUser) return false;
                
                const hashedPassword = EncryptionUtil.hashPassword(password);
                if (hashedPassword === currentUser.masterPasswordHash) {
                    isAuthenticated = true;
                    lastActivityTime = new Date();
                    this.startAutoLockTimer();
                    console.log('[Singleton] Session unlocked');
                    return true;
                }
                return false;
            },
            
            // returns session info for debugging
            getSessionInfo: function() {
                return {
                    isAuthenticated: isAuthenticated,
                    userEmail: currentUser?.email,
                    sessionStartTime: sessionStartTime,
                    lastActivityTime: lastActivityTime,
                    autoLockMinutes: autoLockMinutes
                };
            }
        };
    }
    
    // public interface
    return {
        // gets the singleton instance, creates it if needed
        getInstance: function() {
            if (!instance) {
                instance = createInstance();
                console.log('[Singleton] SessionManager instance created');
            }
            return instance;
        }
    };
})();