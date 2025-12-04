// chain of responsibility pattern for password recovery
// uses 3 security questions in a chain - all must pass to reset password

// abstract handler - base class for security question handlers
class SecurityQuestionHandler {
    constructor() {
        this.nextHandler = null;
        this.questionNumber = 0;
        console.log('[Chain] SecurityQuestionHandler created');
    }
    
    // links this handler to the next one in the chain
    setNext(handler) {
        this.nextHandler = handler;
        console.log(`[Chain] Handler ${this.questionNumber} linked to handler ${handler.questionNumber}`);
        return handler;
    }
    
    // processes the request - override in subclasses
    handle(request) {
        if (this.nextHandler) {
            return this.nextHandler.handle(request);
        }
        return { success: true, message: 'All questions verified' };
    }
    
    // compares user answer with stored answer (case insensitive)
    verifyAnswer(providedAnswer, storedAnswer) {
        const normalizedProvided = providedAnswer.toLowerCase().trim();
        const normalizedStored = storedAnswer.toLowerCase().trim();
        return normalizedProvided === normalizedStored;
    }
}

// handler for question 1: mother's maiden name
class Question1Handler extends SecurityQuestionHandler {
    constructor() {
        super();
        this.questionNumber = 1;
        this.questionText = "What is your mother's maiden name?";
        console.log('[Chain] Question1Handler created');
    }
    
    handle(request) {
        console.log('[Chain] Question1Handler processing');
        
        const { answers, storedAnswers } = request;
        
        if (!answers.q1 || answers.q1.trim() === '') {
            return {
                success: false,
                failedAt: 1,
                message: 'Please answer security question 1'
            };
        }
        
        if (!this.verifyAnswer(answers.q1, storedAnswers.q1)) {
            console.log('[Chain] Question 1 verification failed');
            return {
                success: false,
                failedAt: 1,
                message: 'Security question 1 answer is incorrect'
            };
        }
        
        console.log('[Chain] Question 1 verified successfully');
        
        // pass to next handler if exists
        if (this.nextHandler) {
            return this.nextHandler.handle(request);
        }
        
        return { success: true, message: 'Question 1 verified' };
    }
}

// handler for question 2: first pet's name
class Question2Handler extends SecurityQuestionHandler {
    constructor() {
        super();
        this.questionNumber = 2;
        this.questionText = "What was the name of your first pet?";
        console.log('[Chain] Question2Handler created');
    }
    
    handle(request) {
        console.log('[Chain] Question2Handler processing');
        
        const { answers, storedAnswers } = request;
        
        if (!answers.q2 || answers.q2.trim() === '') {
            return {
                success: false,
                failedAt: 2,
                message: 'Please answer security question 2'
            };
        }
        
        if (!this.verifyAnswer(answers.q2, storedAnswers.q2)) {
            console.log('[Chain] Question 2 verification failed');
            return {
                success: false,
                failedAt: 2,
                message: 'Security question 2 answer is incorrect'
            };
        }
        
        console.log('[Chain] Question 2 verified successfully');
        
        if (this.nextHandler) {
            return this.nextHandler.handle(request);
        }
        
        return { success: true, message: 'Questions 1-2 verified' };
    }
}

// handler for question 3: birth city
class Question3Handler extends SecurityQuestionHandler {
    constructor() {
        super();
        this.questionNumber = 3;
        this.questionText = "What city were you born in?";
        console.log('[Chain] Question3Handler created');
    }
    
    handle(request) {
        console.log('[Chain] Question3Handler processing');
        
        const { answers, storedAnswers } = request;
        
        if (!answers.q3 || answers.q3.trim() === '') {
            return {
                success: false,
                failedAt: 3,
                message: 'Please answer security question 3'
            };
        }
        
        if (!this.verifyAnswer(answers.q3, storedAnswers.q3)) {
            console.log('[Chain] Question 3 verification failed');
            return {
                success: false,
                failedAt: 3,
                message: 'Security question 3 answer is incorrect'
            };
        }
        
        console.log('[Chain] Question 3 verified successfully - All questions passed');
        
        // all done - chain complete
        return {
            success: true,
            message: 'All security questions verified. You may now reset your password.'
        };
    }
}

// manages the chain of handlers
class RecoveryChain {
    constructor() {
        // create handlers
        this.handler1 = new Question1Handler();
        this.handler2 = new Question2Handler();
        this.handler3 = new Question3Handler();
        
        // build the chain: q1 -> q2 -> q3
        this.handler1.setNext(this.handler2).setNext(this.handler3);
        
        console.log('[Chain] RecoveryChain built: Q1 -> Q2 -> Q3');
    }
    
    // runs the verification through all handlers
    verify(answers, storedAnswers) {
        console.log('[Chain] Starting verification chain');
        
        const request = {
            answers: answers,
            storedAnswers: storedAnswers
        };
        
        const result = this.handler1.handle(request);
        
        console.log('[Chain] Verification result:', result);
        return result;
    }
    
    // returns all questions in order
    getQuestions() {
        return [
            { number: 1, text: this.handler1.questionText },
            { number: 2, text: this.handler2.questionText },
            { number: 3, text: this.handler3.questionText }
        ];
    }
}

// global recovery chain instance
const recoveryChain = new RecoveryChain();