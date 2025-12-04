// api utility - handles all backend communication
// replaces localstorage with database-backed storage

const API_BASE_URL = '/api';

const ApiUtil = {
    _token: null,
    _currentUser: null,
    
    // sets the auth token
    setToken: function(token) {
        this._token = token;
        if (token) {
            sessionStorage.setItem('mypass_token', token);
        } else {
            sessionStorage.removeItem('mypass_token');
        }
    },
    
    // gets the current auth token
    getToken: function() {
        if (!this._token) {
            this._token = sessionStorage.getItem('mypass_token');
        }
        return this._token;
    },
    
    // sets the current user
    setCurrentUser: function(user) {
        this._currentUser = user;
        if (user) {
            sessionStorage.setItem('mypass_user', JSON.stringify(user));
        } else {
            sessionStorage.removeItem('mypass_user');
        }
    },
    
    // gets the current user
    getCurrentUser: function() {
        if (!this._currentUser) {
            const stored = sessionStorage.getItem('mypass_user');
            this._currentUser = stored ? JSON.parse(stored) : null;
        }
        return this._currentUser;
    },
    
    // makes an api request with auth header
    async request(endpoint, options = {}) {
        const url = `${API_BASE_URL}${endpoint}`;
        
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        const token = this.getToken();
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }
        
        const response = await fetch(url, {
            ...options,
            headers
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'API request failed');
        }
        
        return data;
    },
    
    // auth methods
    
    // registers a new user
    async register(userData) {
        return this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({
                email: userData.email,
                masterPasswordHash: userData.masterPasswordHash,
                securityQ1: userData.securityQuestions.q1,
                securityQ2: userData.securityQuestions.q2,
                securityQ3: userData.securityQuestions.q3
            })
        });
    },
    
    // logs in a user
    async login(email, passwordHash) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({
                email: email,
                masterPasswordHash: passwordHash
            })
        });
        
        this.setToken(data.token);
        this.setCurrentUser(data.user);
        
        return data;
    },
    
    // logs out current user
    async logout() {
        try {
            await this.request('/auth/logout', {
                method: 'POST'
            });
        } catch (e) {
            // continue with local logout even if api fails
        }
        
        this.setToken(null);
        this.setCurrentUser(null);
    },
    
    // verifies email for password recovery
    async verifyEmail(email) {
        return this.request('/auth/verify-email', {
            method: 'POST',
            body: JSON.stringify({ email })
        });
    },
    
    // gets security answers for verification
    async getSecurityAnswers(email) {
        return this.request('/auth/verify-questions', {
            method: 'POST',
            body: JSON.stringify({ email, answers: {} })
        });
    },
    
    // resets the master password
    async resetPassword(email, newPasswordHash) {
        return this.request('/auth/reset-password', {
            method: 'POST',
            body: JSON.stringify({ email, newPasswordHash })
        });
    },
    
    // vault methods
    
    // gets all vault items, optionally filtered by type
    async getVaultItems(type = null) {
        const endpoint = type && type !== 'all' 
            ? `/vault?type=${type}` 
            : '/vault';
        
        const data = await this.request(endpoint);
        return data.items;
    },
    
    // creates a new vault item
    async createVaultItem(item) {
        const data = await this.request('/vault', {
            method: 'POST',
            body: JSON.stringify(item)
        });
        return data.item;
    },
    
    // updates a vault item
    async updateVaultItem(itemId, item) {
        return this.request(`/vault/${itemId}`, {
            method: 'PUT',
            body: JSON.stringify(item)
        });
    },
    
    // deletes a vault item
    async deleteVaultItem(itemId) {
        return this.request(`/vault/${itemId}`, {
            method: 'DELETE'
        });
    },
    
    // settings methods
    
    // gets user settings
    async getSettings() {
        return this.request('/settings');
    },
    
    // updates user settings
    async updateSettings(settings) {
        return this.request('/settings', {
            method: 'PUT',
            body: JSON.stringify(settings)
        });
    }
};