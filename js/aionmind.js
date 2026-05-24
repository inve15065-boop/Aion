/**
 * AionMind - Professional AI Assistant for AionSkill
 * Communicates with secure backend API
 */
class AionMind {
    constructor() {
        this.isOpen = false;
        this.isLoading = false;
        this.history = [];
        this.apiEndpoint = '/api/aionmind/chat';
        this.init();
    }

    async init() {
        // Wait for body to be available
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.createUI());
        } else {
            this.createUI();
        }

        // Initialize from session if available
        this.loadLocalHistory();
    }

    createUI() {
        if (document.getElementById('aionmind-widget')) return;

        const widget = document.createElement('div');
        widget.id = 'aionmind-widget';
        widget.innerHTML = `
            <style>
                #aionmind-widget {
                    position: fixed;
                    bottom: 25px;
                    right: 25px;
                    z-index: 10000;
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                }
                .aionmind-fab {
                    width: 60px;
                    height: 60px;
                    border-radius: 50%;
                    background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%);
                    color: white;
                    border: none;
                    cursor: pointer;
                    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.2);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .aionmind-fab:hover {
                    transform: scale(1.05) translateY(-2px);
                    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
                }
                .aionmind-fab svg {
                    width: 30px;
                    height: 30px;
                }
                .aionmind-container {
                    position: absolute;
                    bottom: 80px;
                    right: 0;
                    width: 400px;
                    height: 600px;
                    background: white;
                    border-radius: 16px;
                    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.15);
                    display: none;
                    flex-direction: column;
                    overflow: hidden;
                    border: 1px solid rgba(0,0,0,0.05);
                    transform-origin: bottom right;
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                }
                .aionmind-container.active {
                    display: flex;
                    animation: aionmind-appear 0.3s ease-out;
                }
                @keyframes aionmind-appear {
                    from { opacity: 0; transform: scale(0.9) translateY(20px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }
                .aionmind-header {
                    padding: 20px;
                    background: #f9fafb;
                    border-bottom: 1px solid #f3f4f6;
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                }
                .aionmind-header-info {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                .aionmind-avatar {
                    width: 32px;
                    height: 32px;
                    background: #4f46e5;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-weight: bold;
                    font-size: 14px;
                }
                .aionmind-header h3 {
                    margin: 0;
                    font-size: 16px;
                    font-weight: 600;
                    color: #111827;
                }
                .aionmind-close {
                    background: none;
                    border: none;
                    color: #6b7280;
                    cursor: pointer;
                    padding: 4px;
                    border-radius: 4px;
                }
                .aionmind-close:hover { background: #f3f4f6; color: #111827; }
                .aionmind-messages {
                    flex: 1;
                    overflow-y: auto;
                    padding: 20px;
                    display: flex;
                    flex-direction: column;
                    gap: 16px;
                    background: white;
                }
                .aionmind-msg {
                    max-width: 85%;
                    padding: 12px 16px;
                    border-radius: 12px;
                    font-size: 14px;
                    line-height: 1.5;
                }
                .aionmind-msg.user {
                    align-self: flex-end;
                    background: #4f46e5;
                    color: white;
                    border-bottom-right-radius: 2px;
                }
                .aionmind-msg.ai {
                    align-self: flex-start;
                    background: #f3f4f6;
                    color: #1f2937;
                    border-bottom-left-radius: 2px;
                }
                .aionmind-input-area {
                    padding: 16px;
                    border-top: 1px solid #f3f4f6;
                    display: flex;
                    gap: 8px;
                }
                .aionmind-input {
                    flex: 1;
                    border: 1px solid #d1d5db;
                    border-radius: 8px;
                    padding: 10px 14px;
                    font-size: 14px;
                    outline: none;
                    transition: border-color 0.2s;
                }
                .aionmind-input:focus { border-color: #4f46e5; }
                .aionmind-send {
                    background: #4f46e5;
                    color: white;
                    border: none;
                    border-radius: 8px;
                    width: 40px;
                    height: 40px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    transition: background 0.2s;
                }
                .aionmind-send:hover { background: #4338ca; }
                .aionmind-send:disabled { opacity: 0.5; cursor: not-allowed; }
                .typing {
                    display: flex;
                    gap: 4px;
                    padding: 8px 12px;
                    background: #f3f4f6;
                    border-radius: 12px;
                    width: fit-content;
                }
                .dot {
                    width: 6px;
                    height: 6px;
                    background: #9ca3af;
                    border-radius: 50%;
                    animation: bounce 1.4s infinite ease-in-out both;
                }
                .dot:nth-child(1) { animation-delay: -0.32s; }
                .dot:nth-child(2) { animation-delay: -0.16s; }
                @keyframes bounce {
                    0%, 80%, 100% { transform: scale(0); }
                    40% { transform: scale(1.0); }
                }
                @media (max-width: 480px) {
                    .aionmind-container {
                        width: calc(100vw - 40px);
                        height: calc(100vh - 120px);
                        right: -10px;
                    }
                }
            </style>
            
            <button class="aionmind-fab" id="aionmind-fab">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                </svg>
            </button>
            
            <div class="aionmind-container" id="aionmind-container">
                <div class="aionmind-header">
                    <div class="aionmind-header-info">
                        <div class="aionmind-avatar">A</div>
                        <h3>AionMind AI</h3>
                    </div>
                    <button class="aionmind-close" id="aionmind-close">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                        </svg>
                    </button>
                </div>
                <div class="aionmind-messages" id="aionmind-messages">
                    <div class="aionmind-msg ai">Hello! I'm AionMind, your AI learning assistant. How can I help you today?</div>
                </div>
                <div class="aionmind-input-area">
                    <input type="text" class="aionmind-input" id="aionmind-input" placeholder="Type your message..." autocomplete="off">
                    <button class="aionmind-send" id="aionmind-send">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="22" y1="2" x2="11" y2="13"></line>
                            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                        </svg>
                    </button>
                </div>
            </div>
        `;
        document.body.appendChild(widget);
        this.setupListeners();
    }

    setupListeners() {
        const fab = document.getElementById('aionmind-fab');
        const close = document.getElementById('aionmind-close');
        const send = document.getElementById('aionmind-send');
        const input = document.getElementById('aionmind-input');
        const container = document.getElementById('aionmind-container');

        fab.addEventListener('click', () => {
            this.isOpen = !this.isOpen;
            container.classList.toggle('active', this.isOpen);
            if (this.isOpen) input.focus();
        });

        close.addEventListener('click', () => {
            this.isOpen = false;
            container.classList.remove('active');
        });

        send.addEventListener('click', () => this.sendMessage());
        input.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.sendMessage();
        });
    }

    async sendMessage() {
        const input = document.getElementById('aionmind-input');
        const message = input.value.trim();
        if (!message || this.isLoading) return;

        input.value = '';
        this.addMessage('user', message);
        this.showTyping(true);

        // First try backend API, if that fails use fallback mode
        try {
            const token = await this.getAuthToken();
            const response = await fetch(this.apiEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify({
                    message: message,
                    conversationHistory: this.history.slice(-10) // Last 10 messages for context
                })
            });

            const data = await response.json();
            this.showTyping(false);

            if (data.success) {
                this.addMessage('ai', data.response);
                this.history.push({ role: 'user', content: message });
                this.history.push({ role: 'ai', content: data.response });
                this.saveLocalHistory();
            } else {
                throw new Error(data.error);
            }
        } catch (error) {
            // Fallback to local AI-like responses
            console.warn('AionMind backend unavailable, using fallback responses');
            this.showTyping(false);
            const aiResponse = this.getFallbackResponse(message);
            this.addMessage('ai', aiResponse);
            this.history.push({ role: 'user', content: message });
            this.history.push({ role: 'ai', content: aiResponse });
            this.saveLocalHistory();
        }
    }

    getFallbackResponse(message) {
        const lower = message.toLowerCase();
        
        // Greetings
        if (lower.match(/^(hi|hello|hey|greetings|good morning|good afternoon|good evening)/)) {
            return "Hello! 😊 I'm AionMind, your AI learning assistant here on AionSkill! How can I help you today?";
        }
        
        // Help
        if (lower.includes('help') || lower.includes('what can you do') || lower.includes('capabilities')) {
            return "I can help you with:\n• **Learning tips** - How to study effectively\n• **Skill recommendations** - Suggesting skills to learn\n• **Course questions** - Answering about courses on AionSkill\n• **Career advice** - Interview prep & career guidance\n\nWhat would you like to explore?";
        }
        
        // Study tips
        if (lower.includes('study') || lower.includes('learn') || lower.includes('tip')) {
            return "Here are some effective learning tips:\n1. **Pomodoro Technique** - 25 mins study, 5 mins break\n2. **Active Recall** - Quiz yourself instead of re-reading\n3. **Spaced Repetition** - Review material at increasing intervals\n4. **Teach Others** - Explaining concepts helps you retain them!\n\nWould you like tips on a specific skill?";
        }
        
        // Skills
        if (lower.includes('skill') || lower.includes('what should i learn')) {
            return "Great question! Here are in-demand skills you can explore:\n• 🖥️ **Programming** (Python, JavaScript, Java)\n• 📊 **Data Science** & Analytics\n• 🎨 **UI/UX Design**\n• 📱 **Mobile App Development**\n• 📈 **Digital Marketing**\n\nWhat area interests you most?";
        }
        
        // Courses
        if (lower.includes('course') || lower.includes('enroll')) {
            return "AionSkill offers various courses! To enroll:\n1. Go to your **Student Dashboard**\n2. Browse available courses\n3. Click \"Enroll\" on a course you like\n\nIf you're already enrolled, check your \"My Courses\" section!";
        }
        
        // Certificates
        if (lower.includes('certificate') || lower.includes('certification')) {
            return "Certificates are a great way to showcase your skills! On AionSkill:\n• Complete course requirements to earn certificates\n• You can download certificates from your dashboard\n• Certificates are professional and shareable!\n\nKeep learning to unlock more achievements!";
        }
        
        // Career & interview
        if (lower.includes('interview') || lower.includes('job') || lower.includes('career')) {
            return "Career & Interview Tips:\n• **Research the company** before your interview\n• **Practice common questions** - Use the STAR method\n• **Prepare your own questions** to ask the interviewer\n• **Highlight your skills** with specific examples\n\nWould you like help practicing interview questions?";
        }
        
        // Platform help
        if (lower.includes('dashboard') || lower.includes('how to') || lower.includes('where is')) {
            return "Let's navigate AionSkill together!\n• **Student Dashboard** - Manage courses, skills, certificates\n• **Trainer Dashboard** - Create courses & skills\n• **Admin Dashboard** - Manage the platform\n\nIf you're stuck, try checking the navigation menu!";
        }
        
        // Thanks
        if (lower.includes('thank') || lower.includes('thanks')) {
            return "You're very welcome! 😊 I'm always happy to help! Is there anything else you'd like to know?";
        }
        
        // Default
        return "That's an interesting question! I'm here to help you with your learning journey on AionSkill.\n\nWould you like to explore:\n• Learning tips\n• Skill recommendations\n• Course information\n• Career guidance\n\nJust let me know!";
    }

    addMessage(role, text) {
        const container = document.getElementById('aionmind-messages');
        const msg = document.createElement('div');
        msg.className = `aionmind-msg ${role}`;
        
        // Simple Markdown-to-HTML (bold and newlines)
        const formattedText = text
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\n/g, '<br>');
            
        msg.innerHTML = formattedText;
        container.appendChild(msg);
        container.scrollTop = container.scrollHeight;
    }

    showTyping(show) {
        this.isLoading = show;
        const container = document.getElementById('aionmind-messages');
        const existing = document.getElementById('aionmind-typing');
        
        if (show && !existing) {
            const typing = document.createElement('div');
            typing.id = 'aionmind-typing';
            typing.className = 'typing';
            typing.innerHTML = '<div class="dot"></div><div class="dot"></div><div class="dot"></div>';
            container.appendChild(typing);
            container.scrollTop = container.scrollHeight;
        } else if (!show && existing) {
            existing.remove();
        }
    }

    async getAuthToken() {
        return new Promise((resolve) => {
            if (window.firebase && window.firebase.auth) {
                if (window.firebase.auth().currentUser) {
                    window.firebase.auth().currentUser.getIdToken().then(resolve);
                } else {
                    // If not logged in, try to wait a bit for Firebase to init
                    try {
                        const unsubscribe = window.firebase.auth().onAuthStateChanged(user => {
                            unsubscribe();
                            if (user) user.getIdToken().then(resolve);
                            else resolve(null);
                        });
                    } catch (e) {
                        resolve(null);
                    }
                }
            } else {
                resolve(null);
            }
        });
    }

    loadLocalHistory() {
        const saved = localStorage.getItem('aionmind_history');
        if (saved) {
            try {
                this.history = JSON.parse(saved);
                this.history.forEach(msg => this.addMessage(msg.role, msg.content));
            } catch (e) {
                this.history = [];
            }
        }
    }

    saveLocalHistory() {
        localStorage.setItem('aionmind_history', JSON.stringify(this.history.slice(-20)));
    }
}

// Auto-instantiate
window.aionMind = new AionMind();
