// Student Aptitude Exam UI
// Handles: Stream selection, subject selection, exam taking, results display

import { AptitudeSystem } from "./aptitude-system.js";

class StudentAptitudeUI {
  constructor(db, auth, currentUser) {
    this.db = db;
    this.auth = auth;
    this.currentUser = currentUser;
    this.system = null;
    this.currentView = 'home';
    this.timerInterval = null;
    this.timeRemaining = 0;
  }

  async init() {
    try {
      if (!this.currentUser) {
        console.error('User not authenticated');
        document.getElementById('aptitude-container').innerHTML = `
          <div class="aptitude-empty">
            <div class="empty-icon">🔐</div>
            <h3>Authentication Required</h3>
            <p>Please login to access aptitude exams.</p>
          </div>
        `;
        return;
      }

      this.system = new AptitudeSystem(this.db, this.auth);
      await this.system.init(this.currentUser);
      this.renderHome();
    } catch (error) {
      console.error('Error initializing student aptitude UI:', error);
      document.getElementById('aptitude-container').innerHTML = `
        <div class="aptitude-empty">
          <div class="empty-icon">❌</div>
          <h3>Error</h3>
          <p>${error.message}</p>
        </div>
      `;
    }
  }

  // ==================== HOME VIEW ====================
  renderHome() {
    const container = document.getElementById('aptitude-container');
    container.innerHTML = `
      <div class="aptitude-home">
        <div class="aptitude-header">
          <h2>🎯 Aptitude Exam</h2>
          <p>Grade 12 Mock Exam - Natural & Social Streams</p>
        </div>

        <div class="aptitude-menu">
          <button class="aptitude-btn primary" onclick="studentAptitudeUI.selectStream('natural')">
            <span class="icon">🧪</span>
            <span class="text">Natural Stream</span>
            <span class="desc">Math, Physics, Biology, Chemistry</span>
          </button>

          <button class="aptitude-btn primary" onclick="studentAptitudeUI.selectStream('social')">
            <span class="icon">📚</span>
            <span class="text">Social Stream</span>
            <span class="desc">Geography, History, Economics, Civics</span>
          </button>

          <button class="aptitude-btn secondary" onclick="studentAptitudeUI.showHistory()">
            <span class="icon">📋</span>
            <span class="text">Exam History</span>
          </button>
        </div>
      </div>
    `;
    this.currentView = 'home';
  }

  // ==================== STREAM SELECTION ====================
  selectStream(stream) {
    const container = document.getElementById('aptitude-container');
    const subjects = this.system.getSubjects(stream);

    container.innerHTML = `
      <div class="aptitude-stream">
        <div class="aptitude-header">
          <button class="back-btn" onclick="studentAptitudeUI.renderHome()">← Back</button>
          <h2>${stream === 'natural' ? '🧪 Natural Stream' : '📚 Social Stream'}</h2>
          <p>Select a subject to begin</p>
        </div>

        <div class="subjects-grid">
          ${subjects.map(subject => `
            <button class="subject-card" onclick="studentAptitudeUI.startExam('${stream}', '${subject.code}')">
              <span class="subject-icon">${subject.icon}</span>
              <span class="subject-name">${subject.name}</span>
              <span class="subject-questions">51 Questions</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    this.currentView = 'stream';
  }

  // ==================== EXAM TAKING ====================
  async startExam(stream, subject) {
    const result = await this.system.startExam(stream, subject);
    
    if (!result.success) {
      alert('Error: ' + result.error);
      return;
    }

    this.renderExam();
  }

  renderExam() {
    const container = document.getElementById('aptitude-container');
    const question = this.system.getCurrentQuestion();
    const currentIdx = this.system.currentExamData.currentQuestionIndex;
    const totalQuestions = this.system.currentExamData.questions.length;
    const progress = Math.round((currentIdx / totalQuestions) * 100);

    // Start timer
    this.startTimer();

    container.innerHTML = `
      <div class="aptitude-exam">
        <div class="exam-header">
          <div class="exam-info">
            <span class="exam-subject">${this.system.currentExamData.subject.toUpperCase()}</span>
            <span class="exam-progress">Question ${currentIdx + 1} of ${totalQuestions}</span>
          </div>
          <div class="exam-timer" id="timer">
            <span class="timer-icon">⏱️</span>
            <span class="timer-text" id="timer-text">1:00</span>
          </div>
        </div>

        <div class="progress-bar">
          <div class="progress-fill" style="width: ${progress}%"></div>
        </div>

        <div class="exam-content">
          <div class="question-number">Question ${currentIdx + 1}</div>
          <div class="question-text">${question.text}</div>

          <div class="options-container">
            ${['A', 'B', 'C', 'D'].map(option => `
              <label class="option-label">
                <input 
                  type="radio" 
                  name="answer" 
                  value="${option}"
                  ${this.system.currentExamData.answers[currentIdx] === option ? 'checked' : ''}
                  onchange="studentAptitudeUI.recordAnswer('${option}')"
                >
                <span class="option-box">
                  <span class="option-letter">${option}</span>
                  <span class="option-text">${question.options[option]}</span>
                </span>
              </label>
            `).join('')}
          </div>
        </div>

        <div class="exam-footer">
          <button class="btn-secondary" onclick="studentAptitudeUI.confirmQuit()">Quit Exam</button>
          ${currentIdx < totalQuestions - 1 ? `
            <button class="btn-primary" onclick="studentAptitudeUI.nextQuestion()">Next Question</button>
          ` : `
            <button class="btn-success" onclick="studentAptitudeUI.confirmSubmit()">Submit Exam</button>
          `}
        </div>
      </div>
    `;
    this.currentView = 'exam';
  }

  recordAnswer(answer) {
    this.system.recordAnswer(answer);
  }

  nextQuestion() {
    if (this.system.nextQuestion()) {
      this.renderExam();
    }
  }

  startTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    
    this.timeRemaining = 60;
    this.updateTimerDisplay();

    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      this.updateTimerDisplay();

      if (this.timeRemaining <= 0) {
        clearInterval(this.timerInterval);
        this.nextQuestion();
      }
    }, 1000);
  }

  updateTimerDisplay() {
    const timerText = document.getElementById('timer-text');
    if (timerText) {
      const mins = Math.floor(this.timeRemaining / 60);
      const secs = this.timeRemaining % 60;
      timerText.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
      
      // Change color if time running out
      if (this.timeRemaining <= 10) {
        timerText.parentElement.classList.add('warning');
      } else {
        timerText.parentElement.classList.remove('warning');
      }
    }
  }

  confirmSubmit() {
    if (confirm('Are you sure you want to submit? You cannot change your answers after submission.')) {
      this.submitExam();
    }
  }

  confirmQuit() {
    if (confirm('Are you sure you want to quit? Your progress will be lost.')) {
      this.renderHome();
    }
  }

  async submitExam() {
    const result = await this.system.submitExam();
    
    if (!result.success) {
      alert('Error submitting exam: ' + result.error);
      return;
    }

    this.renderResults(result.result);
  }

  // ==================== RESULTS VIEW ====================
  renderResults(result) {
    const container = document.getElementById('aptitude-container');
    const stream = this.system.currentExamData?.stream || 'unknown';
    const subject = this.system.currentExamData?.subject || 'unknown';

    container.innerHTML = `
      <div class="aptitude-results">
        <div class="results-header">
          <h2>📊 Exam Results</h2>
          <p>${subject.toUpperCase()} - ${stream.toUpperCase()} Stream</p>
        </div>

        <div class="results-card ${result.passed ? 'passed' : 'failed'}">
          <div class="result-status">
            ${result.passed ? '✅ PASSED' : '❌ FAILED'}
          </div>
          <div class="result-score">
            <span class="score-number">${result.score}/${result.totalPoints}</span>
            <span class="score-percentage">${result.percentage}%</span>
          </div>
          <div class="result-details">
            <div class="detail-item">
              <span class="detail-label">Correct Answers</span>
              <span class="detail-value">${result.correct}/${result.totalPoints / 2}</span>
            </div>
            <div class="detail-item">
              <span class="detail-label">Passing Score</span>
              <span class="detail-value">75 (${Math.round(75 / result.totalPoints * 100)}%)</span>
            </div>
          </div>
        </div>

        <div class="results-breakdown">
          <h3>Answer Breakdown</h3>
          <div class="breakdown-list" id="breakdown-list"></div>
        </div>

        <div class="results-footer">
          <button class="btn-secondary" onclick="studentAptitudeUI.renderHome()">Back to Home</button>
          <button class="btn-primary" onclick="studentAptitudeUI.showHistory()">View History</button>
        </div>
      </div>
    `;

    // Load breakdown
    this.loadResultsBreakdown(result);
    this.currentView = 'results';
  }

  loadResultsBreakdown(result) {
    const breakdownList = document.getElementById('breakdown-list');
    const questions = this.system.currentExamData.questions;
    const answers = this.system.currentExamData.answers;

    let html = '';
    answers.forEach((answer, idx) => {
      const question = questions[idx];
      const isCorrect = answer === question.correctAnswer;
      
      html += `
        <div class="breakdown-item ${isCorrect ? 'correct' : 'incorrect'}">
          <div class="breakdown-question">Q${idx + 1}: ${question.text}</div>
          <div class="breakdown-answer">
            <span class="your-answer">Your answer: <strong>${answer}</strong> - ${question.options[answer]}</span>
            ${!isCorrect ? `
              <span class="correct-answer">Correct: <strong>${question.correctAnswer}</strong> - ${question.options[question.correctAnswer]}</span>
            ` : ''}
          </div>
        </div>
      `;
    });

    breakdownList.innerHTML = html;
  }

  // ==================== HISTORY VIEW ====================
  async showHistory() {
    const container = document.getElementById('aptitude-container');
    const history = await this.system.getExamHistory();

    if (history.length === 0) {
      container.innerHTML = `
        <div class="aptitude-empty">
          <div class="empty-icon">📋</div>
          <h3>No Exam History</h3>
          <p>You haven't taken any exams yet.</p>
          <button class="btn-primary" onclick="studentAptitudeUI.renderHome()">Start an Exam</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="aptitude-history">
        <div class="aptitude-header">
          <button class="back-btn" onclick="studentAptitudeUI.renderHome()">← Back</button>
          <h2>📋 Exam History</h2>
        </div>

        <div class="history-list">
          ${history.map((attempt, idx) => `
            <div class="history-item ${attempt.passed ? 'passed' : 'failed'}">
              <div class="history-info">
                <span class="history-subject">${attempt.subject.toUpperCase()}</span>
                <span class="history-date">${new Date(attempt.createdAt.toDate()).toLocaleDateString()}</span>
              </div>
              <div class="history-score">
                <span class="score">${attempt.score}/${attempt.totalPoints}</span>
                <span class="percentage">${attempt.percentage}%</span>
              </div>
              <div class="history-status">
                ${attempt.passed ? '✅ PASSED' : '❌ FAILED'}
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this.currentView = 'history';
  }

  // ==================== LEADERBOARD VIEW ====================
  async showLeaderboard() {
    const container = document.getElementById('aptitude-container');
    const leaderboard = await this.system.getLeaderboard();

    if (leaderboard.length === 0) {
      container.innerHTML = `
        <div class="aptitude-empty">
          <div class="empty-icon">🏆</div>
          <h3>No Leaderboard Data</h3>
          <p>No one has taken exams yet.</p>
          <button class="btn-primary" onclick="studentAptitudeUI.renderHome()">Back</button>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="aptitude-leaderboard">
        <div class="aptitude-header">
          <button class="back-btn" onclick="studentAptitudeUI.renderHome()">← Back</button>
          <h2>🏆 Leaderboard</h2>
          <p>Top Performers - All Time</p>
        </div>

        <div class="leaderboard-table">
          <div class="leaderboard-header">
            <span class="rank">Rank</span>
            <span class="name">Student</span>
            <span class="subject">Subject</span>
            <span class="score">Score</span>
            <span class="percentage">%</span>
          </div>
          ${leaderboard.map((entry, idx) => `
            <div class="leaderboard-row ${idx < 3 ? 'top-' + (idx + 1) : ''}">
              <span class="rank">${idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}</span>
              <span class="name">${entry.userName}</span>
              <span class="subject">${entry.subject.toUpperCase()}</span>
              <span class="score">${entry.score}/${entry.totalPoints}</span>
              <span class="percentage">${entry.percentage}%</span>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this.currentView = 'leaderboard';
  }
}

// Initialize globally
let studentAptitudeUI = null;

function createStudentAptitudeUI(db, auth, currentUser) {
  if (!studentAptitudeUI) {
    studentAptitudeUI = new StudentAptitudeUI(db, auth, currentUser);
  }
  return studentAptitudeUI;
}

async function initStudentAptitudeUI(db, auth, currentUser) {
  const ui = createStudentAptitudeUI(db, auth, currentUser);
  await ui.init();
  // Make it globally accessible for onclick handlers
  window.studentAptitudeUI = ui;
}

export { StudentAptitudeUI, createStudentAptitudeUI, initStudentAptitudeUI };
