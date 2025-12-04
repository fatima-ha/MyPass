// proxy pattern for data masking
// controls access to sensitive fields like passwords, card numbers, ssn, etc.

// handles masking and unmasking of sensitive data
class SensitiveDataHandler {
    constructor() {
        this.unmaskedFields = new Set();
        console.log('[Proxy] SensitiveDataHandler created');
    }
    
    // list of field types that should be masked
    static get SENSITIVE_FIELDS() {
        return [
            'username',
            'password',
            'cardNumber',
            'cvv',
            'passportNumber',
            'licenseNumber',
            'ssn'
        ];
    }
    
    // checks if a field type is sensitive
    isSensitiveField(fieldType) {
        return SensitiveDataHandler.SENSITIVE_FIELDS.includes(fieldType);
    }
    
    // masks a value based on its type
    mask(value, fieldType) {
        if (!value || value.length === 0) {
            return '';
        }
        
        console.log('[Proxy] Masking field:', fieldType);
        
        switch (fieldType) {
            case 'username':
                // show first char, mask rest
                if (value.length <= 2) return '•'.repeat(value.length);
                return value.charAt(0) + '•'.repeat(value.length - 1);
                
            case 'password':
                // full mask
                return '•'.repeat(Math.min(value.length, 12));
                
            case 'cardNumber':
                // show last 4 digits
                const cleaned = value.replace(/\s/g, '');
                if (cleaned.length <= 4) return '•'.repeat(cleaned.length);
                return '•••• •••• •••• ' + cleaned.slice(-4);
                
            case 'cvv':
                // full mask
                return '•'.repeat(value.length);
                
            case 'passportNumber':
                // show first 2 chars
                if (value.length <= 2) return '•'.repeat(value.length);
                return value.slice(0, 2) + '•'.repeat(value.length - 2);
                
            case 'licenseNumber':
                // show last 3 chars
                if (value.length <= 3) return '•'.repeat(value.length);
                return '•'.repeat(value.length - 3) + value.slice(-3);
                
            case 'ssn':
                // show last 4 digits
                const cleanedSSN = value.replace(/\D/g, '');
                if (cleanedSSN.length <= 4) return '•'.repeat(cleanedSSN.length);
                return '•••-••-' + cleanedSSN.slice(-4);
                
            default:
                // mask all but first 2 chars
                if (value.length <= 2) return '•'.repeat(value.length);
                return value.slice(0, 2) + '•'.repeat(value.length - 2);
        }
    }
    
    // returns the actual value (unmasked)
    unmask(value, fieldType) {
        console.log('[Proxy] Unmasking field:', fieldType);
        return value;
    }
    
    // toggles masked state of a field
    toggleMask(fieldId) {
        if (this.unmaskedFields.has(fieldId)) {
            this.unmaskedFields.delete(fieldId);
            console.log('[Proxy] Field masked:', fieldId);
            return false;
        } else {
            this.unmaskedFields.add(fieldId);
            console.log('[Proxy] Field unmasked:', fieldId);
            return true;
        }
    }
    
    // checks if a field is currently unmasked
    isUnmasked(fieldId) {
        return this.unmaskedFields.has(fieldId);
    }
    
    // resets all fields to masked state
    maskAll() {
        this.unmaskedFields.clear();
        console.log('[Proxy] All fields masked');
    }
}

// proxy that controls access to vault item data
class DataProxy {
    constructor(item, handler) {
        this.item = item;
        this.handler = handler;
        console.log('[Proxy] DataProxy created for item:', item.name);
    }
    
    // gets field value, masked or unmasked based on current state
    getField(fieldName, fieldType) {
        const fieldId = `${this.item.id}-${fieldName}`;
        const value = this.item[fieldName];
        
        if (!value) return '';
        
        // if not sensitive, return as is
        if (!this.handler.isSensitiveField(fieldType)) {
            return value;
        }
        
        // return masked or unmasked based on state
        if (this.handler.isUnmasked(fieldId)) {
            return this.handler.unmask(value, fieldType);
        } else {
            return this.handler.mask(value, fieldType);
        }
    }
    
    // gets the actual value for copying to clipboard
    getActualValue(fieldName) {
        return this.item[fieldName] || '';
    }
    
    // toggles the masked state of a field
    toggleField(fieldName) {
        const fieldId = `${this.item.id}-${fieldName}`;
        return this.handler.toggleMask(fieldId);
    }
    
    // checks if a specific field is unmasked
    isFieldUnmasked(fieldName) {
        const fieldId = `${this.item.id}-${fieldName}`;
        return this.handler.isUnmasked(fieldId);
    }
}

// helper to create a proxy for a vault item
function createDataProxy(item, handler) {
    return new DataProxy(item, handler);
}

// global sensitive data handler instance
const sensitiveDataHandler = new SensitiveDataHandler();