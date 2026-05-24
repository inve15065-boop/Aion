// Admin/Trainer Aptitude Management UI
// Handles: Question management, bulk uploads, exports

import { AptitudeSystem } from "./aptitude-system.js";

class AdminAptitudeUI {
  constructor(db, auth, currentUser) {
    this.db = db;
    this.auth = auth;
    this.currentUser = currentUser;
    this.system = null;
    this.currentView = 'home';
    this.selectedStream = null;
    this.selectedSubject = null;
  }

  async init() {
    try {
      if (!this.currentUser) {
        console.error('User not authenticated');
        document.getElementById('aptitude-admin-container').innerHTML = `
          <div class="aptitude-empty">
            <div class="empty-icon">🔐</div>
            <h3>Authentication Required</h3>
            <p>Please login to manage questions.</p>
          </div>
        `;
        return;
      }

      this.system = new AptitudeSystem(this.db, this.auth);
      await this.system.init(this.currentUser);
      this.renderHome();
    } catch (error) {
      console.error('Error initializing admin aptitude UI:', error);
      document.getElementById('aptitude-admin-container').innerHTML = `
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
    const container = document.getElementById('aptitude-admin-container');
    container.innerHTML = `
      <div class="aptitude-admin-home">
        <div class="admin-header">
          <h2>⚙️ Aptitude Question Management</h2>
          <p>Add, edit, and manage exam questions</p>
        </div>

        <div class="admin-menu">
          <button class="admin-btn primary" onclick="adminAptitudeUI.selectStream('natural')">
            <span class="icon">🧪</span>
            <span class="text">Natural Stream</span>
            <span class="desc">Math, Physics, Biology, Chemistry</span>
          </button>

          <button class="admin-btn primary" onclick="adminAptitudeUI.selectStream('social')">
            <span class="icon">📚</span>
            <span class="text">Social Stream</span>
            <span class="desc">Geography, History, Economics, Civics</span>
          </button>
        </div>
      </div>
    `;
    this.currentView = 'home';
  }

  // ==================== STREAM SELECTION ====================
  selectStream(stream) {
    this.selectedStream = stream;
    const container = document.getElementById('aptitude-admin-container');
    const subjects = this.system.getSubjects(stream);

    container.innerHTML = `
      <div class="aptitude-admin-stream">
        <div class="admin-header">
          <button class="back-btn" onclick="adminAptitudeUI.renderHome()">← Back</button>
          <h2>${stream === 'natural' ? '🧪 Natural Stream' : '📚 Social Stream'}</h2>
        </div>

        <div class="stream-actions">
          <button class="btn-secondary" onclick="adminAptitudeUI.showBulkUpload()">
            📤 Bulk Upload (CSV/JSON)
          </button>
        </div>

        <div class="subjects-grid">
          ${subjects.map(subject => `
            <button class="subject-card" onclick="adminAptitudeUI.selectSubject('${subject.code}', '${subject.name}')">
              <span class="subject-icon">${subject.icon}</span>
              <span class="subject-name">${subject.name}</span>
              <span class="subject-action">Manage →</span>
            </button>
          `).join('')}
        </div>
      </div>
    `;
    this.currentView = 'stream';
  }

  // ==================== SUBJECT MANAGEMENT ====================
  async selectSubject(subjectCode, subjectName) {
    this.selectedSubject = subjectCode;
    const container = document.getElementById('aptitude-admin-container');
    const questions = await this.system.getQuestionsForSubject(this.selectedStream, subjectCode);

    container.innerHTML = `
      <div class="aptitude-admin-subject">
        <div class="admin-header">
          <button class="back-btn" onclick="adminAptitudeUI.selectStream('${this.selectedStream}')">← Back</button>
          <h2>${subjectName} Questions</h2>
          <span class="question-count">${questions.length} questions</span>
        </div>

        <div class="subject-actions">
          <button class="btn-primary" onclick="adminAptitudeUI.showAddQuestion()">
            ➕ Add Single Question
          </button>
          <button class="btn-secondary" onclick="adminAptitudeUI.showExportOptions()">
            📥 Export Questions
          </button>
        </div>

        <div class="questions-list" id="questions-list">
          ${questions.length === 0 ? `
            <div class="empty-state">
              <p>No questions yet. Add your first question!</p>
            </div>
          ` : questions.map((q, idx) => `
            <div class="question-item">
              <div class="question-header">
                <span class="question-num">Q${idx + 1}</span>
                <span class="question-difficulty difficulty-${q.difficulty}">${q.difficulty}</span>
              </div>
              <div class="question-text">${q.text}</div>
              <div class="question-options">
                <div class="option">A) ${q.options.A}</div>
                <div class="option">B) ${q.options.B}</div>
                <div class="option">C) ${q.options.C}</div>
                <div class="option">D) ${q.options.D}</div>
              </div>
              <div class="question-answer">
                <strong>Answer:</strong> ${q.correctAnswer}
              </div>
              <div class="question-actions">
                <button class="btn-danger" onclick="adminAptitudeUI.deleteQuestion('${q.id}')">
                  🗑️ Delete
                </button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
    this.currentView = 'subject';
  }

  // ==================== ADD SINGLE QUESTION ====================
  showAddQuestion() {
    const container = document.getElementById('aptitude-admin-container');
    
    container.innerHTML = `
      <div class="aptitude-admin-add">
        <div class="admin-header">
          <button class="back-btn" onclick="adminAptitudeUI.selectSubject('${this.selectedSubject}', '${this.selectedSubject}')">← Back</button>
          <h2>Add New Question</h2>
        </div>

        <form class="question-form" onsubmit="adminAptitudeUI.submitQuestion(event)">
          <div class="form-group">
            <label>Question Text *</label>
            <textarea id="question-text" required placeholder="Enter the question..."></textarea>
          </div>

          <div class="form-group">
            <label>Option A *</label>
            <input type="text" id="option-a" required placeholder="Enter option A...">
          </div>

          <div class="form-group">
            <label>Option B *</label>
            <input type="text" id="option-b" required placeholder="Enter option B...">
          </div>

          <div class="form-group">
            <label>Option C *</label>
            <input type="text" id="option-c" required placeholder="Enter option C...">
          </div>

          <div class="form-group">
            <label>Option D *</label>
            <input type="text" id="option-d" required placeholder="Enter option D...">
          </div>

          <div class="form-group">
            <label>Correct Answer *</label>
            <select id="correct-answer" required>
              <option value="">Select correct answer...</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="C">C</option>
              <option value="D">D</option>
            </select>
          </div>

          <div class="form-group">
            <label>Difficulty Level</label>
            <select id="difficulty">
              <option value="easy">Easy</option>
              <option value="medium" selected>Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>

          <div class="form-actions">
            <button type="button" class="btn-secondary" onclick="adminAptitudeUI.selectSubject('${this.selectedSubject}', '${this.selectedSubject}')">
              Cancel
            </button>
            <button type="submit" class="btn-primary">
              Add Question
            </button>
          </div>
        </form>
      </div>
    `;
    this.currentView = 'add';
  }

  async submitQuestion(event) {
    event.preventDefault();

    const questionData = {
      text: document.getElementById('question-text').value,
      optionA: document.getElementById('option-a').value,
      optionB: document.getElementById('option-b').value,
      optionC: document.getElementById('option-c').value,
      optionD: document.getElementById('option-d').value,
      correctAnswer: document.getElementById('correct-answer').value,
      difficulty: document.getElementById('difficulty').value
    };

    const result = await this.system.addQuestion(this.selectedStream, this.selectedSubject, questionData);

    if (result.success) {
      alert('Question added successfully!');
      this.selectSubject(this.selectedSubject, this.selectedSubject);
    } else {
      alert('Error: ' + result.error);
    }
  }

  // ==================== BULK UPLOAD ====================
  showBulkUpload() {
    const container = document.getElementById('aptitude-admin-container');
    
    container.innerHTML = `
      <div class="aptitude-admin-bulk">
        <div class="admin-header">
          <button class="back-btn" onclick="adminAptitudeUI.selectStream('${this.selectedStream}')">← Back</button>
          <h2>Bulk Upload Questions</h2>
        </div>

        <div class="bulk-tabs">
          <button class="tab-btn active" onclick="adminAptitudeUI.showCSVUpload()">CSV Upload</button>
          <button class="tab-btn" onclick="adminAptitudeUI.showJSONUpload()">JSON Upload</button>
          <button class="tab-btn" onclick="adminAptitudeUI.showCSVTemplate()">CSV Template</button>
        </div>

        <div id="bulk-content"></div>
      </div>
    `;
    this.showCSVUpload();
  }

  showCSVUpload() {
    const content = document.getElementById('bulk-content');
    content.innerHTML = `
      <div class="bulk-upload-section">
        <h3>Upload CSV File</h3>
        <p>Format: Subject, Question, OptionA, OptionB, OptionC, OptionD, CorrectAnswer, Difficulty</p>
        
        <div class="upload-area" id="csv-upload-area">
          <input type="file" id="csv-file" accept=".csv" onchange="adminAptitudeUI.handleCSVUpload(event)">
          <p>Click to select CSV file or drag and drop</p>
        </div>

        <div id="upload-results"></div>
      </div>
    `;

    // Drag and drop
    const uploadArea = document.getElementById('csv-upload-area');
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });
    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) {
        this.uploadCSV(file);
      }
    });
  }

  handleCSVUpload(event) {
    const file = event.target.files[0];
    if (file) {
      this.uploadCSV(file);
    }
  }

  async uploadCSV(file) {
    const results = await this.system.bulkUploadCSV(this.selectedStream, file);
    this.showUploadResults(results);
  }

  showJSONUpload() {
    const content = document.getElementById('bulk-content');
    content.innerHTML = `
      <div class="bulk-upload-section">
        <h3>Upload JSON File</h3>
        <p>Format: Array of objects with subject, question, optionA, optionB, optionC, optionD, correctAnswer, difficulty</p>
        
        <div class="upload-area" id="json-upload-area">
          <input type="file" id="json-file" accept=".json" onchange="adminAptitudeUI.handleJSONUpload(event)">
          <p>Click to select JSON file or drag and drop</p>
        </div>

        <div id="upload-results"></div>
      </div>
    `;

    // Drag and drop
    const uploadArea = document.getElementById('json-upload-area');
    uploadArea.addEventListener('dragover', (e) => {
      e.preventDefault();
      uploadArea.classList.add('dragover');
    });
    uploadArea.addEventListener('dragleave', () => {
      uploadArea.classList.remove('dragover');
    });
    uploadArea.addEventListener('drop', (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) {
        this.uploadJSON(file);
      }
    });
  }

  handleJSONUpload(event) {
    const file = event.target.files[0];
    if (file) {
      this.uploadJSON(file);
    }
  }

  async uploadJSON(file) {
    const results = await this.system.bulkUploadJSON(this.selectedStream, file);
    this.showUploadResults(results);
  }

  showCSVTemplate() {
    const content = document.getElementById('bulk-content');
    const template = `Subject,Question,OptionA,OptionB,OptionC,OptionD,CorrectAnswer,Difficulty
Mathematics,"What is 2+2?","3","4","5","6","B","easy"
Physics,"What is the SI unit of force?","Joule","Newton","Watt","Pascal","B","medium"
Chemistry,"What is H2O?","Oxygen","Water","Hydrogen","Acid","B","easy"`;

    content.innerHTML = `
      <div class="bulk-upload-section">
        <h3>CSV Template</h3>
        <p>Copy this template and fill in your questions:</p>
        <textarea readonly style="width: 100%; height: 300px; font-family: monospace;">${template}</textarea>
        <button class="btn-primary" onclick="adminAptitudeUI.downloadTemplate()">📥 Download Template</button>
      </div>
    `;
  }

  downloadTemplate() {
    const template = `Subject,Question,OptionA,OptionB,OptionC,OptionD,CorrectAnswer,Difficulty
Mathematics,"What is 2+2?","3","4","5","6","B","easy"
Physics,"What is the SI unit of force?","Joule","Newton","Watt","Pascal","B","medium"`;

    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'aptitude-template.csv';
    a.click();
  }

  showUploadResults(results) {
    const resultsDiv = document.getElementById('upload-results');
    resultsDiv.innerHTML = `
      <div class="upload-results">
        <div class="result-summary">
          <span class="success">✅ ${results.success} added</span>
          <span class="failed">❌ ${results.failed} failed</span>
        </div>
        ${results.errors.length > 0 ? `
          <div class="errors">
            <h4>Errors:</h4>
            <ul>
              ${results.errors.map(err => `<li>${err}</li>`).join('')}
            </ul>
          </div>
        ` : ''}
        <button class="btn-primary" onclick="adminAptitudeUI.selectSubject('${this.selectedSubject}', '${this.selectedSubject}')">
          Back to Subject
        </button>
      </div>
    `;
  }

  // ==================== EXPORT ====================
  showExportOptions() {
    const container = document.getElementById('aptitude-admin-container');
    
    container.innerHTML = `
      <div class="aptitude-admin-export">
        <div class="admin-header">
          <button class="back-btn" onclick="adminAptitudeUI.selectSubject('${this.selectedSubject}', '${this.selectedSubject}')">← Back</button>
          <h2>Export Questions</h2>
        </div>

        <div class="export-options">
          <button class="export-btn" onclick="adminAptitudeUI.exportCSV()">
            <span class="icon">📊</span>
            <span class="text">Export as CSV</span>
          </button>

          <button class="export-btn" onclick="adminAptitudeUI.exportJSON()">
            <span class="icon">📋</span>
            <span class="text">Export as JSON</span>
          </button>
        </div>
      </div>
    `;
  }

  async exportCSV() {
    const csv = await this.system.exportQuestionsCSV(this.selectedStream, this.selectedSubject);
    if (csv) {
      this.downloadFile(csv, `${this.selectedSubject}-questions.csv`, 'text/csv');
    }
  }

  async exportJSON() {
    const json = await this.system.exportQuestionsJSON(this.selectedStream, this.selectedSubject);
    if (json) {
      this.downloadFile(json, `${this.selectedSubject}-questions.json`, 'application/json');
    }
  }

  downloadFile(content, filename, type) {
    const blob = new Blob([content], { type });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  }

  // ==================== DELETE ====================
  async deleteQuestion(questionId) {
    if (confirm('Are you sure you want to delete this question?')) {
      const result = await this.system.deleteQuestion(questionId);
      if (result.success) {
        alert('Question deleted!');
        this.selectSubject(this.selectedSubject, this.selectedSubject);
      } else {
        alert('Error: ' + result.error);
      }
    }
  }
}

// Initialize globally
let adminAptitudeUI = null;

function createAdminAptitudeUI(db, auth, currentUser) {
  if (!adminAptitudeUI) {
    adminAptitudeUI = new AdminAptitudeUI(db, auth, currentUser);
  }
  return adminAptitudeUI;
}

async function initAdminAptitudeUI(db, auth, currentUser) {
  const ui = createAdminAptitudeUI(db, auth, currentUser);
  await ui.init();
  // Make it globally accessible for onclick handlers
  window.adminAptitudeUI = ui;
}

export { AdminAptitudeUI, createAdminAptitudeUI, initAdminAptitudeUI };
