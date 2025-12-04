// validation utility
// handles input validation for emails, passwords, cards, etc.

const ValidationUtil = {
    // checks if email format is valid
    isValidEmail: function(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    },
    
    // checks password strength and returns detailed results
    checkPasswordStrength: function(password) {
        const result = {
            score: 0,
            level: 'weak',
            feedback: [],
            isWeak: true
        };
        
        if (!password) {
            result.feedback.push('Password is required');
            return result;
        }
        
        // length checks
        if (password.length >= 8) {
            result.score += 1;
        } else {
            result.feedback.push('Password should be at least 8 characters');
        }
        
        if (password.length >= 12) {
            result.score += 1;
        }
        
        if (password.length >= 16) {
            result.score += 1;
        }
        
        // character type checks
        if (/[A-Z]/.test(password)) {
            result.score += 1;
        } else {
            result.feedback.push('Add uppercase letters (A-Z)');
        }
        
        if (/[a-z]/.test(password)) {
            result.score += 1;
        } else {
            result.feedback.push('Add lowercase letters (a-z)');
        }
        
        if (/[0-9]/.test(password)) {
            result.score += 1;
        } else {
            result.feedback.push('Add numbers (0-9)');
        }
        
        if (/[^A-Za-z0-9]/.test(password)) {
            result.score += 1;
        } else {
            result.feedback.push('Add special characters (!@#$%^&*)');
        }
        
        // check for common patterns (deduct points)
        if (/^[a-zA-Z]+$/.test(password)) {
            result.score -= 1;
            result.feedback.push('Avoid using only letters');
        }
        
        if (/^[0-9]+$/.test(password)) {
            result.score -= 1;
            result.feedback.push('Avoid using only numbers');
        }
        
        if (/(.)\1{2,}/.test(password)) {
            result.score -= 1;
            result.feedback.push('Avoid repeating characters');
        }
        
        // common passwords check
        const commonPasswords = [
            'password', '123456', '12345678', 'qwerty', 'abc123',
            'password1', 'admin', 'letmein', 'welcome', 'monkey'
        ];
        
        if (commonPasswords.includes(password.toLowerCase())) {
            result.score = 0;
            result.feedback = ['This is a commonly used password'];
        }
        
        // determine level based on score
        result.score = Math.max(0, result.score);
        
        if (result.score <= 2) {
            result.level = 'weak';
            result.isWeak = true;
        } else if (result.score <= 4) {
            result.level = 'fair';
            result.isWeak = false;
        } else if (result.score <= 5) {
            result.level = 'good';
            result.isWeak = false;
        } else {
            result.level = 'strong';
            result.isWeak = false;
        }
        
        return result;
    },
    
    // generates a warning message for weak passwords
    getPasswordWarning: function(password) {
        const strength = this.checkPasswordStrength(password);
        
        if (strength.level === 'weak') {
            if (strength.feedback.length > 0) {
                return 'Weak password: ' + strength.feedback.slice(0, 2).join(', ');
            }
            return 'Warning: This password is weak and may be easy to guess.';
        }
        
        return '';
    },
    
    // validates credit card number using luhn algorithm
    isValidCardNumber: function(cardNumber) {
        const cleaned = cardNumber.replace(/[\s-]/g, '');
        
        if (!/^\d{13,19}$/.test(cleaned)) {
            return false;
        }
        
        // luhn algorithm
        let sum = 0;
        let isEven = false;
        
        for (let i = cleaned.length - 1; i >= 0; i--) {
            let digit = parseInt(cleaned[i], 10);
            
            if (isEven) {
                digit *= 2;
                if (digit > 9) {
                    digit -= 9;
                }
            }
            
            sum += digit;
            isEven = !isEven;
        }
        
        return sum % 10 === 0;
    },
    
    // validates cvv format (3-4 digits)
    isValidCVV: function(cvv) {
        return /^\d{3,4}$/.test(cvv);
    },
    
    // validates expiry date format (MM/YY)
    isValidExpiry: function(expiry) {
        if (!/^\d{2}\/\d{2}$/.test(expiry)) {
            return false;
        }
        
        const [month, year] = expiry.split('/').map(Number);
        
        if (month < 1 || month > 12) {
            return false;
        }
        
        const currentYear = new Date().getFullYear() % 100;
        const currentMonth = new Date().getMonth() + 1;
        
        // check if not expired
        if (year < currentYear || (year === currentYear && month < currentMonth)) {
            return false;
        }
        
        return true;
    },
    
    // formats card number with spaces
    formatCardNumber: function(cardNumber) {
        const cleaned = cardNumber.replace(/\D/g, '');
        const groups = cleaned.match(/.{1,4}/g);
        return groups ? groups.join(' ') : '';
    },
    
    // formats expiry as MM/YY
    formatExpiry: function(expiry) {
        const cleaned = expiry.replace(/\D/g, '');
        
        if (cleaned.length >= 2) {
            return cleaned.slice(0, 2) + '/' + cleaned.slice(2, 4);
        }
        
        return cleaned;
    },
    
    // validates ssn format (9 digits)
    isValidSSN: function(ssn) {
        const cleaned = ssn.replace(/\D/g, '');
        return cleaned.length === 9;
    },
    
    // formats ssn with dashes (XXX-XX-XXXX)
    formatSSN: function(ssn) {
        const cleaned = ssn.replace(/\D/g, '');
        
        if (cleaned.length >= 5) {
            return cleaned.slice(0, 3) + '-' + cleaned.slice(3, 5) + '-' + cleaned.slice(5, 9);
        } else if (cleaned.length >= 3) {
            return cleaned.slice(0, 3) + '-' + cleaned.slice(3);
        }
        
        return cleaned;
    },
    
    // validates url format
    isValidURL: function(url) {
        if (!url) return true; // url is optional
        
        try {
            new URL(url);
            return true;
        } catch {
            return false;
        }
    },
    
    // sanitizes input to prevent xss
    sanitize: function(input) {
        if (!input) return '';
        
        const div = document.createElement('div');
        div.textContent = input;
        return div.innerHTML;
    }
};