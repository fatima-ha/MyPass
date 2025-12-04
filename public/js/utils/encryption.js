// encryption utility
// provides hashing and encryption for passwords and vault data
// note: simplified for demo, use proper crypto libs in production

const EncryptionUtil = {
    // simple hash function for passwords
    // in production use bcrypt, scrypt, or argon2
    hashPassword: function(password) {
        let hash = 0;
        const str = password + 'mypass_salt_2024';
        
        for (let i = 0; i < str.length; i++) {
            const char = str.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        
        // convert to positive hex string
        const positiveHash = Math.abs(hash).toString(16);
        
        // add additional complexity
        let result = '';
        for (let i = 0; i < positiveHash.length; i++) {
            result += positiveHash.charCodeAt(i).toString(16);
        }
        
        return result.padStart(32, '0');
    },
    
    // encrypts data using xor cipher
    // in production use aes-256-gcm
    encrypt: function(data, key) {
        if (!data) return '';
        
        const keyStr = this.hashPassword(key);
        let encrypted = '';
        
        for (let i = 0; i < data.length; i++) {
            const charCode = data.charCodeAt(i) ^ keyStr.charCodeAt(i % keyStr.length);
            encrypted += String.fromCharCode(charCode);
        }
        
        // convert to base64 for safe storage
        return btoa(unescape(encodeURIComponent(encrypted)));
    },
    
    // decrypts data encrypted with encrypt()
    decrypt: function(encryptedData, key) {
        if (!encryptedData) return '';
        
        try {
            const keyStr = this.hashPassword(key);
            const data = decodeURIComponent(escape(atob(encryptedData)));
            let decrypted = '';
            
            for (let i = 0; i < data.length; i++) {
                const charCode = data.charCodeAt(i) ^ keyStr.charCodeAt(i % keyStr.length);
                decrypted += String.fromCharCode(charCode);
            }
            
            return decrypted;
        } catch (e) {
            console.error('Decryption failed:', e);
            return '';
        }
    },
    
    // generates a unique id for vault items
    generateId: function() {
        return 'item_' + Date.now().toString(36) + '_' + Math.random().toString(36).substr(2, 9);
    },
    
    // encrypts sensitive fields in a vault item
    encryptVaultItem: function(item, key) {
        const encrypted = { ...item };
        
        const sensitiveFields = {
            login: ['username', 'password', 'url'],
            creditcard: ['cardNumber', 'cvv', 'cardHolder'],
            identity: ['ssn', 'passportNumber', 'licenseNumber', 'firstName', 'lastName'],
            securenote: ['content']
        };
        
        const fields = sensitiveFields[item.type] || [];
        
        fields.forEach(field => {
            if (encrypted[field]) {
                encrypted[field] = this.encrypt(encrypted[field], key);
            }
        });
        
        return encrypted;
    },
    
    // decrypts sensitive fields in a vault item
    decryptVaultItem: function(item, key) {
        const decrypted = { ...item };
        
        const sensitiveFields = {
            login: ['username', 'password', 'url'],
            creditcard: ['cardNumber', 'cvv', 'cardHolder'],
            identity: ['ssn', 'passportNumber', 'licenseNumber', 'firstName', 'lastName'],
            securenote: ['content']
        };
        
        const fields = sensitiveFields[item.type] || [];
        
        fields.forEach(field => {
            if (decrypted[field]) {
                decrypted[field] = this.decrypt(decrypted[field], key);
            }
        });
        
        return decrypted;
    }
};