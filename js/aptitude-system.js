// Aptitude Exam System - Complete Implementation
// Handles: Question management, exam taking, scoring, history, leaderboard

import { 
  collection, 
  addDoc, 
  deleteDoc, 
  doc, 
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

class AptitudeSystem {
  constructor(db, auth) {
    this.db = db;
    this.auth = auth;
    this.currentUser = null;
    this.examInProgress = false;
    this.currentExamData = null;
    this.initialized = false;
  }

  // ==================== INITIALIZATION ====================
  async init(user) {
    try {
      this.currentUser = user;
      this.initialized = !!user;
      return this.initialized;
    } catch (error) {
      console.error('Aptitude system init error:', error);
      return false;
    }
  }

  // ==================== ADMIN/TRAINER: QUESTION MANAGEMENT ====================

  // Add single question
  async addQuestion(stream, subject, questionData) {
    try {
      if (!this.validateQuestion(questionData)) {
        throw new Error('Invalid question format');
      }

      // Check for duplicates
      const duplicate = await this.checkDuplicate(stream, subject, questionData.text);
      if (duplicate) {
        throw new Error('Question already exists');
      }

      const docRef = await addDoc(collection(this.db, 'aptitude_questions'), {
        stream: stream, // 'natural' or 'social'
        subject: subject,
        text: questionData.text,
        options: {
          A: questionData.optionA,
          B: questionData.optionB,
          C: questionData.optionC,
          D: questionData.optionD
        },
        correctAnswer: questionData.correctAnswer,
        difficulty: questionData.difficulty || 'medium', // easy, medium, hard
        createdBy: this.currentUser.uid,
        createdAt: new Date(),
        updatedAt: new Date()
      });

      return { success: true, id: docRef.id };
    } catch (error) {
      console.error('Error adding question:', error);
      return { success: false, error: error.message };
    }
  }

  // Bulk upload CSV
  async bulkUploadCSV(stream, csvFile) {
    try {
      const text = await csvFile.text();
      const lines = text.split('\n').filter(line => line.trim());
      
      if (lines.length < 2) {
        throw new Error('CSV must have header and at least one question');
      }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const requiredHeaders = ['subject', 'question', 'optiona', 'optionb', 'optionc', 'optiond', 'correctanswer'];
      
      const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
      if (missingHeaders.length > 0) {
        throw new Error(`Missing columns: ${missingHeaders.join(', ')}`);
      }

      const results = { success: 0, failed: 0, errors: [] };
      const questions = [];

      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length < 7) continue;

        const questionData = {
          subject: values[headers.indexOf('subject')],
          text: values[headers.indexOf('question')],
          optionA: values[headers.indexOf('optiona')],
          optionB: values[headers.indexOf('optionb')],
          optionC: values[headers.indexOf('optionc')],
          optionD: values[headers.indexOf('optiond')],
          correctAnswer: values[headers.indexOf('correctanswer')].toUpperCase(),
          difficulty: values[headers.indexOf('difficulty')] || 'medium'
        };

        if (this.validateQuestion(questionData)) {
          questions.push(questionData);
        } else {
          results.failed++;
          results.errors.push(`Row ${i + 1}: Invalid format`);
        }
      }

      // Add all valid questions
      for (const q of questions) {
        const result = await this.addQuestion(stream, q.subject, q);
        if (result.success) {
          results.success++;
        } else {
          results.failed++;
          results.errors.push(`${q.text}: ${result.error}`);
        }
      }

      return results;
    } catch (error) {
      console.error('Error uploading CSV:', error);
      return { success: 0, failed: 0, errors: [error.message] };
    }
  }

  // Bulk upload JSON
  async bulkUploadJSON(stream, jsonFile) {
    try {
      const text = await jsonFile.text();
      const data = JSON.parse(text);

      if (!Array.isArray(data)) {
        throw new Error('JSON must be an array of questions');
      }

      const results = { success: 0, failed: 0, errors: [] };

      for (let i = 0; i < data.length; i++) {
        const q = data[i];
        const questionData = {
          subject: q.subject,
          text: q.question || q.text,
          optionA: q.optionA || q.A,
          optionB: q.optionB || q.B,
          optionC: q.optionC || q.C,
          optionD: q.optionD || q.D,
          correctAnswer: (q.correctAnswer || q.answer).toUpperCase(),
          difficulty: q.difficulty || 'medium'
        };

        if (this.validateQuestion(questionData)) {
          const result = await this.addQuestion(stream, q.subject, questionData);
          if (result.success) {
            results.success++;
          } else {
            results.failed++;
            results.errors.push(`Question ${i + 1}: ${result.error}`);
          }
        } else {
          results.failed++;
          results.errors.push(`Question ${i + 1}: Invalid format`);
        }
      }

      return results;
    } catch (error) {
      console.error('Error uploading JSON:', error);
      return { success: 0, failed: 0, errors: [error.message] };
    }
  }

  // Get all questions for a subject
  async getQuestionsForSubject(stream, subject) {
    try {
      const q = query(
        collection(this.db, 'aptitude_questions'),
        where('stream', '==', stream),
        where('subject', '==', subject)
      );
      const snapshot = await getDocs(q);

      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error fetching questions:', error);
      return [];
    }
  }

  // Delete question
  async deleteQuestion(questionId) {
    try {
      await deleteDoc(doc(this.db, 'aptitude_questions', questionId));
      return { success: true };
    } catch (error) {
      console.error('Error deleting question:', error);
      return { success: false, error: error.message };
    }
  }

  // Export questions as CSV
  async exportQuestionsCSV(stream, subject) {
    try {
      const questions = await this.getQuestionsForSubject(stream, subject);
      
      let csv = 'Subject,Question,OptionA,OptionB,OptionC,OptionD,CorrectAnswer,Difficulty\n';
      
      questions.forEach(q => {
        const row = [
          q.subject,
          `"${q.text}"`,
          `"${q.options.A}"`,
          `"${q.options.B}"`,
          `"${q.options.C}"`,
          `"${q.options.D}"`,
          q.correctAnswer,
          q.difficulty
        ].join(',');
        csv += row + '\n';
      });

      return csv;
    } catch (error) {
      console.error('Error exporting CSV:', error);
      return null;
    }
  }

  // Export questions as JSON
  async exportQuestionsJSON(stream, subject) {
    try {
      const questions = await this.getQuestionsForSubject(stream, subject);
      
      const formatted = questions.map(q => ({
        subject: q.subject,
        question: q.text,
        optionA: q.options.A,
        optionB: q.options.B,
        optionC: q.options.C,
        optionD: q.options.D,
        correctAnswer: q.correctAnswer,
        difficulty: q.difficulty
      }));

      return JSON.stringify(formatted, null, 2);
    } catch (error) {
      console.error('Error exporting JSON:', error);
      return null;
    }
  }

  // ==================== STUDENT: EXAM TAKING ====================

  // Start exam
  async startExam(stream, subject) {
    try {
      const questions = await this.getQuestionsForSubject(stream, subject);
      
      if (questions.length === 0) {
        throw new Error('No questions available for this subject');
      }

      // Shuffle questions
      const shuffled = this.shuffleArray(questions);

      this.currentExamData = {
        stream: stream,
        subject: subject,
        questions: shuffled,
        answers: new Array(shuffled.length).fill(null),
        currentQuestionIndex: 0,
        startTime: new Date(),
        timePerQuestion: 60, // 1 minute per question
        totalTime: shuffled.length * 60
      };

      this.examInProgress = true;
      return { success: true, totalQuestions: shuffled.length };
    } catch (error) {
      console.error('Error starting exam:', error);
      return { success: false, error: error.message };
    }
  }

  // Get current question
  getCurrentQuestion() {
    if (!this.currentExamData) return null;
    return this.currentExamData.questions[this.currentExamData.currentQuestionIndex];
  }

  // Record answer
  recordAnswer(answer) {
    if (!this.currentExamData) return false;
    this.currentExamData.answers[this.currentExamData.currentQuestionIndex] = answer;
    return true;
  }

  // Move to next question
  nextQuestion() {
    if (!this.currentExamData) return false;
    if (this.currentExamData.currentQuestionIndex < this.currentExamData.questions.length - 1) {
      this.currentExamData.currentQuestionIndex++;
      return true;
    }
    return false;
  }

  // Submit exam
  async submitExam() {
    try {
      if (!this.currentExamData) {
        throw new Error('No exam in progress');
      }

      const result = this.calculateScore();
      const endTime = new Date();

      // Save result to Firestore
      const resultRef = await addDoc(collection(this.db, 'aptitude_results'), {
        userId: this.currentUser.uid,
        stream: this.currentExamData.stream,
        subject: this.currentExamData.subject,
        totalQuestions: this.currentExamData.questions.length,
        correctAnswers: result.correct,
        score: result.score,
        percentage: result.percentage,
        passed: result.passed,
        answers: this.currentExamData.answers.map((ans, idx) => ({
          questionId: this.currentExamData.questions[idx].id,
          studentAnswer: ans,
          correctAnswer: this.currentExamData.questions[idx].correctAnswer,
          isCorrect: ans === this.currentExamData.questions[idx].correctAnswer
        })),
        startTime: this.currentExamData.startTime,
        endTime: endTime,
        duration: Math.round((endTime - this.currentExamData.startTime) / 1000),
        createdAt: new Date()
      });

      this.examInProgress = false;
      this.currentExamData = null;

      return { success: true, resultId: resultRef.id, result };
    } catch (error) {
      console.error('Error submitting exam:', error);
      return { success: false, error: error.message };
    }
  }

  // Calculate score
  calculateScore() {
    const questions = this.currentExamData.questions;
    const answers = this.currentExamData.answers;
    let correct = 0;

    answers.forEach((answer, idx) => {
      if (answer === questions[idx].correctAnswer) {
        correct++;
      }
    });

    const pointsPerQuestion = 2;
    const score = correct * pointsPerQuestion;
    const totalPoints = questions.length * pointsPerQuestion;
    const percentage = Math.round((score / totalPoints) * 100);
    const passed = percentage >= 75;

    return { correct, score, totalPoints, percentage, passed };
  }

  // ==================== STUDENT: HISTORY & LEADERBOARD ====================

  // Get exam history for student
  async getExamHistory(stream = null, subject = null) {
    try {
      let constraints = [where('userId', '==', this.currentUser.uid)];

      if (stream) {
        constraints.push(where('stream', '==', stream));
      }
      if (subject) {
        constraints.push(where('subject', '==', subject));
      }

      const q = query(
        collection(this.db, 'aptitude_results'),
        ...constraints,
        orderBy('createdAt', 'desc')
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
    } catch (error) {
      console.error('Error fetching history:', error);
      return [];
    }
  }

  // Get leaderboard - all time
  async getLeaderboard(stream = null, subject = null, limitNum = 50) {
    try {
      let constraints = [];

      if (stream) {
        constraints.push(where('stream', '==', stream));
      }
      if (subject) {
        constraints.push(where('subject', '==', subject));
      }

      const q = query(
        collection(this.db, 'aptitude_results'),
        ...constraints,
        orderBy('score', 'desc'),
        orderBy('createdAt', 'desc'),
        limit(limitNum)
      );
      const snapshot = await getDocs(q);

      const results = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));

      // Get user details
      const leaderboard = await Promise.all(results.map(async (result) => {
        const userDoc = await getDoc(doc(this.db, 'users', result.userId));
        return {
          ...result,
          userName: userDoc.data()?.name || 'Unknown',
          userEmail: userDoc.data()?.email || 'Unknown'
        };
      }));

      return leaderboard;
    } catch (error) {
      console.error('Error fetching leaderboard:', error);
      return [];
    }
  }

  // Get best score for subject
  async getBestScore(stream, subject) {
    try {
      const q = query(
        collection(this.db, 'aptitude_results'),
        where('userId', '==', this.currentUser.uid),
        where('stream', '==', stream),
        where('subject', '==', subject),
        orderBy('score', 'desc'),
        limit(1)
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) return null;
      return snapshot.docs[0].data();
    } catch (error) {
      console.error('Error fetching best score:', error);
      return null;
    }
  }

  // ==================== UTILITY FUNCTIONS ====================

  validateQuestion(questionData) {
    return (
      questionData.text &&
      questionData.optionA &&
      questionData.optionB &&
      questionData.optionC &&
      questionData.optionD &&
      ['A', 'B', 'C', 'D'].includes(questionData.correctAnswer.toUpperCase())
    );
  }

  async checkDuplicate(stream, subject, questionText) {
    try {
      const q = query(
        collection(this.db, 'aptitude_questions'),
        where('stream', '==', stream),
        where('subject', '==', subject),
        where('text', '==', questionText)
      );
      const snapshot = await getDocs(q);

      return !snapshot.empty;
    } catch (error) {
      console.error('Error checking duplicate:', error);
      return false;
    }
  }

  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // Get subjects for a stream
  getSubjects(stream) {
    const subjects = {
      natural: [
        { name: 'Mathematics', icon: '🔢', code: 'math' },
        { name: 'Physics', icon: '⚛️', code: 'physics' },
        { name: 'Biology', icon: '🧬', code: 'biology' },
        { name: 'Chemistry', icon: '🧪', code: 'chemistry' }
      ],
      social: [
        { name: 'Geography', icon: '🌍', code: 'geography' },
        { name: 'History', icon: '📖', code: 'history' },
        { name: 'Economics', icon: '💰', code: 'economics' },
        { name: 'Civics & Ethics', icon: '🏛️', code: 'civics' }
      ]
    };
    return subjects[stream] || [];
  }
}

// Initialize globally
let aptitudeSystem = null;

function createAptitudeSystem(db, auth) {
  aptitudeSystem = new AptitudeSystem(db, auth);
  return aptitudeSystem;
}

export { AptitudeSystem, createAptitudeSystem };
