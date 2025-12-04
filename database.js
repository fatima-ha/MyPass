// database module - sqlite setup and queries
// tables: users, vault_items, settings

const Database = require('better-sqlite3');
const path = require('path');

const dbPath = path.join(__dirname, 'mypass.db');
const db = new Database(dbPath);

// creates all tables if they don't exist
function initializeDatabase() {
    console.log('Initializing database...');
    
    db.pragma('foreign_keys = ON');
    
    // users table - stores accounts and security questions
    db.exec(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE NOT NULL,
            master_password_hash TEXT NOT NULL,
            security_q1 TEXT NOT NULL,
            security_q2 TEXT NOT NULL,
            security_q3 TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
    
    // vault_items table - stores all vault entries
    // types: login, creditcard, identity, securenote
    db.exec(`
        CREATE TABLE IF NOT EXISTS vault_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            type TEXT NOT NULL CHECK(type IN ('login', 'creditcard', 'identity', 'securenote')),
            name TEXT NOT NULL,
            
            -- login fields
            username TEXT,
            password TEXT,
            url TEXT,
            
            -- credit card fields
            card_holder TEXT,
            card_number TEXT,
            card_expiry TEXT,
            card_cvv TEXT,
            
            -- identity fields
            first_name TEXT,
            last_name TEXT,
            ssn TEXT,
            passport_number TEXT,
            passport_expiry DATE,
            license_number TEXT,
            license_expiry DATE,
            
            -- secure note fields
            content TEXT,
            
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `);
    
    // settings table - user preferences
    db.exec(`
        CREATE TABLE IF NOT EXISTS settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER UNIQUE NOT NULL,
            auto_lock_minutes INTEGER DEFAULT 5,
            clipboard_clear_minutes INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `);
    
    // indexes for better performance
    db.exec(`
        CREATE INDEX IF NOT EXISTS idx_vault_items_user_id ON vault_items(user_id);
        CREATE INDEX IF NOT EXISTS idx_vault_items_type ON vault_items(type);
        CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
    `);
    
    console.log('Database initialized successfully!');
}

// user operations

// creates a new user account
function createUser(user) {
    const stmt = db.prepare(`
        INSERT INTO users (email, master_password_hash, security_q1, security_q2, security_q3)
        VALUES (?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        user.email.toLowerCase(),
        user.masterPasswordHash,
        user.securityQ1,
        user.securityQ2,
        user.securityQ3
    );
    
    createDefaultSettings(result.lastInsertRowid);
    
    return {
        id: result.lastInsertRowid,
        email: user.email.toLowerCase()
    };
}

// gets a user by email
function getUserByEmail(email) {
    const stmt = db.prepare(`
        SELECT id, email, master_password_hash, security_q1, security_q2, security_q3, created_at
        FROM users
        WHERE email = ?
    `);
    
    return stmt.get(email.toLowerCase()) || null;
}

// gets a user by id
function getUserById(id) {
    const stmt = db.prepare(`
        SELECT id, email, master_password_hash, security_q1, security_q2, security_q3, created_at
        FROM users
        WHERE id = ?
    `);
    
    return stmt.get(id) || null;
}

// updates user's master password
function updateUserPassword(userId, newPasswordHash) {
    const stmt = db.prepare(`
        UPDATE users
        SET master_password_hash = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
    `);
    
    const result = stmt.run(newPasswordHash, userId);
    return result.changes > 0;
}

// vault item operations

// creates a new vault item
function createVaultItem(userId, item) {
    const stmt = db.prepare(`
        INSERT INTO vault_items (
            user_id, type, name,
            username, password, url,
            card_holder, card_number, card_expiry, card_cvv,
            first_name, last_name, ssn, passport_number, passport_expiry, license_number, license_expiry,
            content
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const result = stmt.run(
        userId,
        item.type,
        item.name,
        item.username || null,
        item.password || null,
        item.url || null,
        item.cardHolder || null,
        item.cardNumber || null,
        item.cardExpiry || null,
        item.cardCvv || null,
        item.firstName || null,
        item.lastName || null,
        item.ssn || null,
        item.passportNumber || null,
        item.passportExpiry || null,
        item.licenseNumber || null,
        item.licenseExpiry || null,
        item.content || null
    );
    
    return {
        id: result.lastInsertRowid,
        ...item
    };
}

// gets all vault items for a user, optionally filtered by type
function getVaultItems(userId, type = null) {
    let query = `
        SELECT * FROM vault_items
        WHERE user_id = ?
    `;
    
    const params = [userId];
    
    if (type && type !== 'all') {
        query += ' AND type = ?';
        params.push(type);
    }
    
    query += ' ORDER BY updated_at DESC';
    
    const stmt = db.prepare(query);
    const items = stmt.all(...params);
    
    // convert to camelcase for frontend
    return items.map(item => ({
        id: item.id,
        userId: item.user_id,
        type: item.type,
        name: item.name,
        username: item.username,
        password: item.password,
        url: item.url,
        cardHolder: item.card_holder,
        cardNumber: item.card_number,
        expiry: item.card_expiry,
        cvv: item.card_cvv,
        firstName: item.first_name,
        lastName: item.last_name,
        ssn: item.ssn,
        passportNumber: item.passport_number,
        passportExpiry: item.passport_expiry,
        licenseNumber: item.license_number,
        licenseExpiry: item.license_expiry,
        content: item.content,
        createdAt: item.created_at,
        updatedAt: item.updated_at
    }));
}

// gets a single vault item by id
function getVaultItemById(itemId, userId) {
    const stmt = db.prepare(`
        SELECT * FROM vault_items
        WHERE id = ? AND user_id = ?
    `);
    
    const item = stmt.get(itemId, userId);
    
    if (!item) return null;
    
    return {
        id: item.id,
        userId: item.user_id,
        type: item.type,
        name: item.name,
        username: item.username,
        password: item.password,
        url: item.url,
        cardHolder: item.card_holder,
        cardNumber: item.card_number,
        expiry: item.card_expiry,
        cvv: item.card_cvv,
        firstName: item.first_name,
        lastName: item.last_name,
        ssn: item.ssn,
        passportNumber: item.passport_number,
        passportExpiry: item.passport_expiry,
        licenseNumber: item.license_number,
        licenseExpiry: item.license_expiry,
        content: item.content,
        createdAt: item.created_at,
        updatedAt: item.updated_at
    };
}

// updates a vault item
function updateVaultItem(itemId, userId, item) {
    const stmt = db.prepare(`
        UPDATE vault_items
        SET name = ?,
            username = ?, password = ?, url = ?,
            card_holder = ?, card_number = ?, card_expiry = ?, card_cvv = ?,
            first_name = ?, last_name = ?, ssn = ?,
            passport_number = ?, passport_expiry = ?,
            license_number = ?, license_expiry = ?,
            content = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
    `);
    
    const result = stmt.run(
        item.name,
        item.username || null,
        item.password || null,
        item.url || null,
        item.cardHolder || null,
        item.cardNumber || null,
        item.cardExpiry || null,
        item.cardCvv || null,
        item.firstName || null,
        item.lastName || null,
        item.ssn || null,
        item.passportNumber || null,
        item.passportExpiry || null,
        item.licenseNumber || null,
        item.licenseExpiry || null,
        item.content || null,
        itemId,
        userId
    );
    
    return result.changes > 0;
}

// deletes a vault item
function deleteVaultItem(itemId, userId) {
    const stmt = db.prepare(`
        DELETE FROM vault_items
        WHERE id = ? AND user_id = ?
    `);
    
    const result = stmt.run(itemId, userId);
    return result.changes > 0;
}

// settings operations

// creates default settings for a new user
function createDefaultSettings(userId) {
    const stmt = db.prepare(`
        INSERT INTO settings (user_id, auto_lock_minutes, clipboard_clear_minutes)
        VALUES (?, 5, 1)
    `);
    
    stmt.run(userId);
}

// gets settings for a user
function getSettings(userId) {
    const stmt = db.prepare(`
        SELECT auto_lock_minutes, clipboard_clear_minutes
        FROM settings
        WHERE user_id = ?
    `);
    
    const settings = stmt.get(userId);
    
    return settings || {
        auto_lock_minutes: 5,
        clipboard_clear_minutes: 1
    };
}

// updates settings for a user
function updateSettings(userId, settings) {
    const stmt = db.prepare(`
        UPDATE settings
        SET auto_lock_minutes = ?,
            clipboard_clear_minutes = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
    `);
    
    const result = stmt.run(
        settings.autoLockMinutes,
        settings.clipboardClearMinutes,
        userId
    );
    
    return result.changes > 0;
}

// init db on module load
initializeDatabase();

module.exports = {
    db,
    createUser,
    getUserByEmail,
    getUserById,
    updateUserPassword,
    createVaultItem,
    getVaultItems,
    getVaultItemById,
    updateVaultItem,
    deleteVaultItem,
    getSettings,
    updateSettings
};