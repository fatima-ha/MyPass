// builder pattern for password generation
// builds complex passwords with configurable requirements like length and character types

// password builder - constructs passwords step by step
class PasswordBuilder {
    constructor() {
        this.reset();
        console.log('[Builder] PasswordBuilder created');
    }
    
    // resets builder to default state
    reset() {
        this._length = 16;
        this._includeUppercase = true;
        this._includeLowercase = true;
        this._includeNumbers = true;
        this._includeSymbols = true;
        this._excludeAmbiguous = false;
        this._customCharset = null;
        return this;
    }
    
    // sets password length (min 4, max 128)
    setLength(length) {
        this._length = Math.max(4, Math.min(128, length));
        console.log('[Builder] Length set to:', this._length);
        return this;
    }
    
    // includes or excludes uppercase letters (A-Z)
    includeUppercase(include = true) {
        this._includeUppercase = include;
        console.log('[Builder] Uppercase:', include);
        return this;
    }
    
    // includes or excludes lowercase letters (a-z)
    includeLowercase(include = true) {
        this._includeLowercase = include;
        console.log('[Builder] Lowercase:', include);
        return this;
    }
    
    // includes or excludes numbers (0-9)
    includeNumbers(include = true) {
        this._includeNumbers = include;
        console.log('[Builder] Numbers:', include);
        return this;
    }
    
    // includes or excludes symbols
    includeSymbols(include = true) {
        this._includeSymbols = include;
        console.log('[Builder] Symbols:', include);
        return this;
    }
    
    // excludes ambiguous characters like 0, O, l, 1, I
    excludeAmbiguous(exclude = true) {
        this._excludeAmbiguous = exclude;
        console.log('[Builder] Exclude ambiguous:', exclude);
        return this;
    }
    
    // sets a custom character set (overrides other settings)
    setCustomCharset(charset) {
        this._customCharset = charset;
        console.log('[Builder] Custom charset set');
        return this;
    }
    
    // builds and returns the final password
    build() {
        let charset = '';
        
        if (this._customCharset) {
            charset = this._customCharset;
        } else {
            const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
            const lowercase = 'abcdefghijklmnopqrstuvwxyz';
            const numbers = '0123456789';
            const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
            const ambiguous = '0O1lI';
            
            if (this._includeUppercase) {
                charset += uppercase;
            }
            if (this._includeLowercase) {
                charset += lowercase;
            }
            if (this._includeNumbers) {
                charset += numbers;
            }
            if (this._includeSymbols) {
                charset += symbols;
            }
            
            // remove ambiguous characters if requested
            if (this._excludeAmbiguous) {
                for (const char of ambiguous) {
                    charset = charset.replace(new RegExp(char, 'g'), '');
                }
            }
        }
        
        // fallback to lowercase if nothing selected
        if (charset.length === 0) {
            charset = 'abcdefghijklmnopqrstuvwxyz';
            console.warn('[Builder] No charset specified, using lowercase letters');
        }
        
        // generate password using crypto api for secure randomness
        let password = '';
        const array = new Uint32Array(this._length);
        window.crypto.getRandomValues(array);
        
        for (let i = 0; i < this._length; i++) {
            password += charset[array[i] % charset.length];
        }
        
        // make sure password has at least one of each selected type
        password = this._ensureRequirements(password, charset);
        
        console.log('[Builder] Password built, length:', password.length);
        return password;
    }
    
    // ensures password has at least one char from each selected category
    _ensureRequirements(password, charset) {
        const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const lowercase = 'abcdefghijklmnopqrstuvwxyz';
        const numbers = '0123456789';
        const symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';
        
        let passwordArray = password.split('');
        let position = 0;
        
        // helper to get random char from string
        const getRandomChar = (str) => {
            const array = new Uint32Array(1);
            window.crypto.getRandomValues(array);
            return str[array[0] % str.length];
        };
        
        // add uppercase if needed
        if (this._includeUppercase && !this._customCharset) {
            if (!/[A-Z]/.test(password)) {
                passwordArray[position % this._length] = getRandomChar(uppercase);
                position++;
            }
        }
        
        // add lowercase if needed
        if (this._includeLowercase && !this._customCharset) {
            if (!/[a-z]/.test(password)) {
                passwordArray[position % this._length] = getRandomChar(lowercase);
                position++;
            }
        }
        
        // add number if needed
        if (this._includeNumbers && !this._customCharset) {
            if (!/[0-9]/.test(password)) {
                passwordArray[position % this._length] = getRandomChar(numbers);
                position++;
            }
        }
        
        // add symbol if needed
        if (this._includeSymbols && !this._customCharset) {
            if (!/[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password)) {
                passwordArray[position % this._length] = getRandomChar(symbols);
                position++;
            }
        }
        
        return passwordArray.join('');
    }
    
    // returns current builder config
    getConfiguration() {
        return {
            length: this._length,
            uppercase: this._includeUppercase,
            lowercase: this._includeLowercase,
            numbers: this._includeNumbers,
            symbols: this._includeSymbols,
            excludeAmbiguous: this._excludeAmbiguous,
            hasCustomCharset: this._customCharset !== null
        };
    }
}

// password director - provides preset password configurations
class PasswordDirector {
    constructor() {
        this.builder = new PasswordBuilder();
        console.log('[Builder] PasswordDirector created');
    }
    
    // sets a custom builder instance
    setBuilder(builder) {
        this.builder = builder;
    }
    
    // creates a simple password (lowercase and numbers only)
    buildSimplePassword(length = 12) {
        console.log('[Builder] Director: Building simple password');
        return this.builder
            .reset()
            .setLength(length)
            .includeUppercase(false)
            .includeLowercase(true)
            .includeNumbers(true)
            .includeSymbols(false)
            .build();
    }
    
    // creates a standard password (all character types)
    buildStandardPassword(length = 16) {
        console.log('[Builder] Director: Building standard password');
        return this.builder
            .reset()
            .setLength(length)
            .includeUppercase(true)
            .includeLowercase(true)
            .includeNumbers(true)
            .includeSymbols(true)
            .build();
    }
    
    // creates a strong password (longer, all types, no ambiguous chars)
    buildStrongPassword(length = 24) {
        console.log('[Builder] Director: Building strong password');
        return this.builder
            .reset()
            .setLength(length)
            .includeUppercase(true)
            .includeLowercase(true)
            .includeNumbers(true)
            .includeSymbols(true)
            .excludeAmbiguous(true)
            .build();
    }
    
    // creates a PIN (numbers only)
    buildPIN(length = 6) {
        console.log('[Builder] Director: Building PIN');
        return this.builder
            .reset()
            .setLength(length)
            .includeUppercase(false)
            .includeLowercase(false)
            .includeNumbers(true)
            .includeSymbols(false)
            .build();
    }
    
    // creates a custom password with the given options
    buildCustomPassword(options) {
        console.log('[Builder] Director: Building custom password');
        this.builder.reset();
        
        if (options.length !== undefined) {
            this.builder.setLength(options.length);
        }
        if (options.uppercase !== undefined) {
            this.builder.includeUppercase(options.uppercase);
        }
        if (options.lowercase !== undefined) {
            this.builder.includeLowercase(options.lowercase);
        }
        if (options.numbers !== undefined) {
            this.builder.includeNumbers(options.numbers);
        }
        if (options.symbols !== undefined) {
            this.builder.includeSymbols(options.symbols);
        }
        if (options.excludeAmbiguous !== undefined) {
            this.builder.excludeAmbiguous(options.excludeAmbiguous);
        }
        
        return this.builder.build();
    }
}

// global password director instance
const passwordDirector = new PasswordDirector();