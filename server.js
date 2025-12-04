// mypass server - express.js backend
// provides rest api for auth, vault, and settings

const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// simple session storage (use proper session management in production)
const sessions = new Map();

// generates a session token
function generateSessionToken() {
    return 'sess_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 16);
}

// middleware to verify session
function authenticateSession(req, res, next) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    
    if (!token || !sessions.has(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    req.user = sessions.get(token);
    req.sessionToken = token;
    next();
}

// auth routes

// register new user
app.post('/api/auth/register', (req, res) => {
    try {
        const { email, masterPasswordHash, securityQ1, securityQ2, securityQ3 } = req.body;
        
        if (!email || !masterPasswordHash || !securityQ1 || !securityQ2 || !securityQ3) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        
        const existingUser = db.getUserByEmail(email);
        if (existingUser) {
            return res.status(409).json({ error: 'An account with this email already exists' });
        }
        
        const user = db.createUser({
            email,
            masterPasswordHash,
            securityQ1,
            securityQ2,
            securityQ3
        });
        
        console.log(`[AUTH] User registered: ${email}`);
        
        res.status(201).json({
            message: 'Account created successfully',
            user: { id: user.id, email: user.email }
        });
        
    } catch (error) {
        console.error('[AUTH] Registration error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// login user
app.post('/api/auth/login', (req, res) => {
    try {
        const { email, masterPasswordHash } = req.body;
        
        if (!email || !masterPasswordHash) {
            return res.status(400).json({ error: 'Email and password are required' });
        }
        
        const user = db.getUserByEmail(email);
        
        if (!user) {
            return res.status(401).json({ error: 'Account not found' });
        }
        
        if (user.master_password_hash !== masterPasswordHash) {
            return res.status(401).json({ error: 'Incorrect master password' });
        }
        
        const token = generateSessionToken();
        sessions.set(token, {
            id: user.id,
            email: user.email
        });
        
        const settings = db.getSettings(user.id);
        
        console.log(`[AUTH] User logged in: ${email}`);
        
        res.json({
            message: 'Login successful',
            token: token,
            user: {
                id: user.id,
                email: user.email
            },
            settings: {
                autoLockMinutes: settings.auto_lock_minutes,
                clipboardClearMinutes: settings.clipboard_clear_minutes
            }
        });
        
    } catch (error) {
        console.error('[AUTH] Login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// logout user
app.post('/api/auth/logout', authenticateSession, (req, res) => {
    sessions.delete(req.sessionToken);
    console.log(`[AUTH] User logged out: ${req.user.email}`);
    res.json({ message: 'Logged out successfully' });
});

// verify email for password recovery
app.post('/api/auth/verify-email', (req, res) => {
    try {
        const { email } = req.body;
        
        if (!email) {
            return res.status(400).json({ error: 'Email is required' });
        }
        
        const user = db.getUserByEmail(email);
        
        if (!user) {
            return res.status(404).json({ error: 'No account found with this email' });
        }
        
        console.log(`[AUTH] Email verified for recovery: ${email}`);
        
        res.json({
            message: 'Email verified',
            userId: user.id
        });
        
    } catch (error) {
        console.error('[AUTH] Email verification error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// verify security questions (chain of responsibility happens on frontend)
app.post('/api/auth/verify-questions', (req, res) => {
    try {
        const { email, answers } = req.body;
        
        if (!email || !answers) {
            return res.status(400).json({ error: 'Email and answers are required' });
        }
        
        const user = db.getUserByEmail(email);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        // return stored answers for client-side verification
        res.json({
            storedAnswers: {
                q1: user.security_q1,
                q2: user.security_q2,
                q3: user.security_q3
            }
        });
        
    } catch (error) {
        console.error('[AUTH] Question verification error:', error);
        res.status(500).json({ error: 'Verification failed' });
    }
});

// reset password after security verification
app.post('/api/auth/reset-password', (req, res) => {
    try {
        const { email, newPasswordHash } = req.body;
        
        if (!email || !newPasswordHash) {
            return res.status(400).json({ error: 'Email and new password are required' });
        }
        
        const user = db.getUserByEmail(email);
        
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }
        
        const success = db.updateUserPassword(user.id, newPasswordHash);
        
        if (!success) {
            return res.status(500).json({ error: 'Failed to update password' });
        }
        
        console.log(`[AUTH] Password reset for: ${email}`);
        
        res.json({ message: 'Password reset successful' });
        
    } catch (error) {
        console.error('[AUTH] Password reset error:', error);
        res.status(500).json({ error: 'Password reset failed' });
    }
});

// vault routes

// get all vault items
app.get('/api/vault', authenticateSession, (req, res) => {
    try {
        const type = req.query.type || null;
        const items = db.getVaultItems(req.user.id, type);
        
        console.log(`[VAULT] Retrieved ${items.length} items for user: ${req.user.email}`);
        
        res.json({ items });
        
    } catch (error) {
        console.error('[VAULT] Get items error:', error);
        res.status(500).json({ error: 'Failed to retrieve vault items' });
    }
});

// get single vault item
app.get('/api/vault/:id', authenticateSession, (req, res) => {
    try {
        const itemId = parseInt(req.params.id, 10);
        const item = db.getVaultItemById(itemId, req.user.id);
        
        if (!item) {
            return res.status(404).json({ error: 'Item not found' });
        }
        
        res.json({ item });
        
    } catch (error) {
        console.error('[VAULT] Get item error:', error);
        res.status(500).json({ error: 'Failed to retrieve item' });
    }
});

// create vault item
app.post('/api/vault', authenticateSession, (req, res) => {
    try {
        const item = req.body;
        
        if (!item.name || !item.type) {
            return res.status(400).json({ error: 'Name and type are required' });
        }
        
        const validTypes = ['login', 'creditcard', 'identity', 'securenote'];
        if (!validTypes.includes(item.type)) {
            return res.status(400).json({ error: 'Invalid item type' });
        }
        
        const createdItem = db.createVaultItem(req.user.id, item);
        
        console.log(`[VAULT] Item created: ${item.name} (${item.type}) for user: ${req.user.email}`);
        
        res.status(201).json({
            message: 'Item created successfully',
            item: createdItem
        });
        
    } catch (error) {
        console.error('[VAULT] Create item error:', error);
        res.status(500).json({ error: 'Failed to create item' });
    }
});

// update vault item
app.put('/api/vault/:id', authenticateSession, (req, res) => {
    try {
        const itemId = parseInt(req.params.id, 10);
        const item = req.body;
        
        if (!item.name) {
            return res.status(400).json({ error: 'Name is required' });
        }
        
        const success = db.updateVaultItem(itemId, req.user.id, item);
        
        if (!success) {
            return res.status(404).json({ error: 'Item not found or unauthorized' });
        }
        
        console.log(`[VAULT] Item updated: ${item.name} for user: ${req.user.email}`);
        
        res.json({ message: 'Item updated successfully' });
        
    } catch (error) {
        console.error('[VAULT] Update item error:', error);
        res.status(500).json({ error: 'Failed to update item' });
    }
});

// delete vault item
app.delete('/api/vault/:id', authenticateSession, (req, res) => {
    try {
        const itemId = parseInt(req.params.id, 10);
        
        const success = db.deleteVaultItem(itemId, req.user.id);
        
        if (!success) {
            return res.status(404).json({ error: 'Item not found or unauthorized' });
        }
        
        console.log(`[VAULT] Item deleted: ID ${itemId} for user: ${req.user.email}`);
        
        res.json({ message: 'Item deleted successfully' });
        
    } catch (error) {
        console.error('[VAULT] Delete item error:', error);
        res.status(500).json({ error: 'Failed to delete item' });
    }
});

// settings routes

// get user settings
app.get('/api/settings', authenticateSession, (req, res) => {
    try {
        const settings = db.getSettings(req.user.id);
        
        res.json({
            autoLockMinutes: settings.auto_lock_minutes,
            clipboardClearMinutes: settings.clipboard_clear_minutes
        });
        
    } catch (error) {
        console.error('[SETTINGS] Get settings error:', error);
        res.status(500).json({ error: 'Failed to retrieve settings' });
    }
});

// update user settings
app.put('/api/settings', authenticateSession, (req, res) => {
    try {
        const { autoLockMinutes, clipboardClearMinutes } = req.body;
        
        const success = db.updateSettings(req.user.id, {
            autoLockMinutes: autoLockMinutes || 5,
            clipboardClearMinutes: clipboardClearMinutes || 1
        });
        
        if (!success) {
            return res.status(500).json({ error: 'Failed to update settings' });
        }
        
        console.log(`[SETTINGS] Settings updated for user: ${req.user.email}`);
        
        res.json({ message: 'Settings updated successfully' });
        
    } catch (error) {
        console.error('[SETTINGS] Update settings error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

// serve frontend for all non-api routes
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// start server
app.listen(PORT, () => {
    console.log('MyPass Password Manager Server');
    console.log(`Server running at: http://localhost:${PORT}`);
    console.log('Database: mypass.db (SQLite)');
});