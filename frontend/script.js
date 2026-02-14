document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const subjectSelection = document.getElementById('subjectSelection');
    const chatView = document.getElementById('chatView');
    const subjectCards = document.querySelectorAll('.subject-card');
    const resetBtn = document.getElementById('resetBtn');
    const currentSubjectTitle = document.getElementById('currentSubjectTitle');
    const subjectNameSpan = document.getElementById('subjectNameSpan');
    const questionInput = document.getElementById('questionInput');
    const askBtn = document.getElementById('askBtn');
    const chatArea = document.getElementById('chatArea');

    // State
    let currentSubject = '';
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = themeToggle.querySelector('.theme-icon');

    // Check Local Storage for Theme
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeIcon.textContent = '🌙';
    }

    // Toggle Theme Logic
    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        if (currentTheme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'light');
            themeIcon.textContent = '☀️';
            localStorage.setItem('theme', 'light');
        } else {
            document.documentElement.setAttribute('data-theme', 'dark');
            themeIcon.textContent = '🌙';
            localStorage.setItem('theme', 'dark');
        }

        // Slight distinct animation pop
        themeToggle.animate([
            { transform: 'scale(1) rotate(0deg)' },
            { transform: 'scale(1.2) rotate(180deg)' },
            { transform: 'scale(1) rotate(360deg)' }
        ], {
            duration: 500,
            easing: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)'
        });
    });

    // Subject Selection Logic
    subjectCards.forEach(card => {
        card.addEventListener('click', () => {
            const subject = card.dataset.subject;
            selectSubject(subject);
        });
    });

    function selectSubject(subject) {
        currentSubject = subject;

        // Update UI Text
        currentSubjectTitle.textContent = `${subject} Explorer`;
        subjectNameSpan.textContent = subject.toLowerCase();

        // Change Theme Color Hint (Optional: could handle via CSS variables dynamically)

        // Transition Views
        subjectSelection.classList.remove('active');
        setTimeout(() => {
            subjectSelection.style.display = 'none';
            chatView.style.display = 'block';
            resetBtn.classList.remove('hidden');

            // Force reflow
            void chatView.offsetWidth;

            chatView.classList.add('active');

            // Clear previous chat if needed or keep history
            chatArea.innerHTML = `
                <div class="message ai-message">
                    Hello! I'm your ${subject} buddy. Ask me anything!
                </div>
            `;

        }, 300); // 300ms matches css transition
    }

    // Reset / Home Logic
    resetBtn.addEventListener('click', () => {
        chatView.classList.remove('active');
        resetBtn.classList.add('hidden');

        setTimeout(() => {
            chatView.style.display = 'none';
            subjectSelection.style.display = 'block';

            // Force reflow
            void subjectSelection.offsetWidth;

            subjectSelection.classList.add('active');
        }, 300);
    });

    // Chat Logic
    askBtn.addEventListener('click', handleUserQuestion);
    questionInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleUserQuestion();
    });

    async function handleUserQuestion() {
        const text = questionInput.value.trim();
        if (!text) return;

        // Clear input immediately
        questionInput.value = '';

        // Add User Message
        addMessage(text, 'user-message');

        // Show Typing Indicator
        const typingId = showTypingIndicator();

        try {
            const response = await fetch("http://localhost:3000/ask", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    question: text,
                    subject: currentSubject
                })
            });

            if (!response.ok) {
                throw new Error(`Server responded with ${response.status}`);
            }

            const data = await response.json();
            removeTypingIndicator(typingId);

            // The backend returns { answer: "..." }
            // To maintain compatibility with Uzbek translation logic if needed,
            // we'll treat the answer as a string or object.
            addMessage(data.answer, 'ai-message', true);

        } catch (error) {
            console.error('Error fetching AI response:', error);
            removeTypingIndicator(typingId);
            addMessage("Sorry, I'm having trouble connecting to my brain right now. Please make sure the backend is running!", 'ai-message');
        }
    }



    function showTypingIndicator() {
        const id = 'typing-' + Date.now();
        const div = document.createElement('div');
        div.className = 'message ai-message typing-indicator';
        div.id = id;
        div.innerHTML = '<div class="typing-dots"><span></span><span></span><span></span></div>';
        chatArea.appendChild(div);
        scrollToBottom();
        return id;
    }

    function removeTypingIndicator(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }

    function typeWriter(element, text, speed = 20) {
        let i = 0;
        element.textContent = '';
        function type() {
            if (i < text.length) {
                element.textContent += text.charAt(i);
                i++;
                scrollToBottom();
                setTimeout(type, speed);
            }
        }
        type();
    }

    /* --- VOICE FEATURES --- */

    // 1. Speech-to-Text (Input)
    const micBtn = document.getElementById('micBtn');
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        micBtn.addEventListener('click', () => {
            if (micBtn.classList.contains('listening')) {
                recognition.stop();
            } else {
                recognition.start();
            }
        });

        recognition.onstart = () => {
            micBtn.classList.add('listening');
            questionInput.placeholder = "Listening...";
        };

        recognition.onend = () => {
            micBtn.classList.remove('listening');
            questionInput.placeholder = "Type or speak your question...";
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            questionInput.value = transcript;
            // Optional: Auto-submit
            // handleUserQuestion(); 
        };
    } else {
        micBtn.style.display = 'none'; // Hide if not supported
        console.log("Speech Recognition not supported in this browser.");
    }

    // 2. Text-to-Speech (Output)
    // 2. Text-to-Speech (Output) with Natural Voice
    function speakText(text, btn) {
        if ('speechSynthesis' in window) {
            const synth = window.speechSynthesis;

            if (synth.speaking) {
                synth.cancel();
                // If we clicked the same button, just stop.
                if (btn.classList.contains('speaking')) {
                    btn.classList.remove('speaking');
                    btn.textContent = '🔊';
                    return;
                }
                // If different button, continue to speak new text (reset others)
                document.querySelectorAll('.tts-btn').forEach(b => {
                    b.classList.remove('speaking');
                    b.textContent = '🔊';
                });
            }

            const utterance = new SpeechSynthesisUtterance(text);

            // --- Natural Voice Selection ---
            // Try to find a high-quality voice (Google, Microsoft, etc.)
            const voices = synth.getVoices();
            console.log("Available voices:", voices.map(v => v.name)); // Debugging

            const preferredVoice = voices.find(v =>
                v.name.includes('Google US English') ||
                v.name.includes('Google UK English Female') ||
                v.name.includes('Microsoft Zira') ||
                v.name.includes('Samantha')
            );

            if (preferredVoice) {
                utterance.voice = preferredVoice;
                // Slightly slower rate for natural feel if using a fast system voice
                // utterance.rate = 0.9; 
            }
            // -------------------------------

            utterance.onstart = () => {
                btn.classList.add('speaking');
                btn.textContent = '⏹️';
            };
            utterance.onend = () => {
                btn.classList.remove('speaking');
                btn.textContent = '🔊';
            };

            // Error handling
            utterance.onerror = (e) => {
                console.error("Speech error", e);
                btn.classList.remove('speaking');
                btn.textContent = '🔊';
            };

            synth.speak(utterance);
        } else {
            alert("Sorry, your browser doesn't support Text-to-Speech.");
        }
    }

    // Modify addMessage to include TTS button
    function addMessage(content, className, animateType = false) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${className}`;

        let textToShow = "";
        let translationToShow = "";

        // Handle content being an object (English + Uzbek) or string
        if (typeof content === 'object' && content !== null) {
            textToShow = content.text;
            translationToShow = content.translation;
        } else {
            textToShow = content;
        }

        // Text Content Container
        const contentSpan = document.createElement('span');

        if (animateType) {
            msgDiv.appendChild(contentSpan);

            typeWriter(contentSpan, textToShow);

            // Append TTS button for AI messages
            if (className.includes('ai-message')) {
                const ttsBtn = document.createElement('button');
                ttsBtn.className = 'tts-btn';
                ttsBtn.textContent = '🔊';
                ttsBtn.onclick = () => speakText(textToShow, ttsBtn);
                msgDiv.appendChild(ttsBtn);

                // Append Translation
                if (translationToShow) {
                    setTimeout(() => {
                        const sep = document.createElement('div');
                        sep.className = 'translation-separator';
                        msgDiv.appendChild(sep);

                        const translationSpan = document.createElement('span');
                        translationSpan.className = 'translation-text';
                        translationSpan.textContent = `(Uzbek: ${translationToShow})`;
                        msgDiv.appendChild(translationSpan);

                        scrollToBottom();
                    }, textToShow.length * 20 + 500);
                }
            }
            chatArea.appendChild(msgDiv);
        } else {
            contentSpan.textContent = textToShow;
            msgDiv.appendChild(contentSpan);
            chatArea.appendChild(msgDiv);
        }

        scrollToBottom();
    }

    // Mock AI Logic
    async function getMockAIResponse(question, subject) {
        const q = question.toLowerCase();

        // Helper to return object
        const answer = (eng, uzb) => ({ text: eng, translation: uzb });

        if (subject === 'Math') {
            if (q.includes('+')) return answer(
                "That's addition! Let's count together. The answer is based on adding the two numbers.",
                "Bu qo'shish! Keling, birga sanaymiz. Javob ikki raqamni qo'shishga asoslangan."
            );
            return answer(
                "Math is like a puzzle! Numbers help us understand the world.",
                "Matematika boshqotirmaga o'xshaydi! Raqamlar bizga dunyoni tushunishga yordam beradi."
            );
        }
        if (subject === 'Geography') {
            if (q.includes('capital')) return answer(
                "Oh, capitals are important cities! For example, Paris is the capital of France.",
                "O, poytaxtlar muhim shaharlar! Masalan, Parij Fransiyaning poytaxti."
            );
            return answer(
                "The world is huge! There are 7 continents and 5 oceans.",
                "Dunyo juda katta! 7 qit'a va 5 okean mavjud."
            );
        }

        // Generics
        const responses = [
            answer("That's a great question! Let's think about it...", "Bu ajoyib savol! Keling, buni o'ylab ko'raylik..."),
            answer("Wow, you are very curious! Here is what I know...", "Voy, siz juda qiziquvchansiz! Mana men bilganlarim..."),
            answer("I love learning about this too! Using simple words...", "Men ham bu haqda o'rganishni yaxshi ko'raman! Oddiy so'zlar bilan aytganda..."),
        ];

        const randomResp = responses[Math.floor(Math.random() * responses.length)];
        return {
            text: randomResp.text + " (Simplified answer for " + subject + ")",
            translation: randomResp.translation + " (" + subject + " uchun oddiy javob)"
        };
    }
});
