import { auth, db } from "./firebase-config.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  getDoc,
  query,
  where,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Create quiz
export async function createQuiz(trainerId, courseId, quizData) {
  try {
    const quiz = await addDoc(collection(db, "quizzes"), {
      trainerId: trainerId,
      courseId: courseId,
      title: quizData.title,
      description: quizData.description,
      questions: quizData.questions, // Array of question objects
      totalPoints: quizData.totalPoints,
      passingScore: quizData.passingScore,
      timeLimit: quizData.timeLimit, // in minutes
      createdAt: new Date().toISOString(),
      status: "active"
    });

    return quiz.id;
  } catch (error) {
    console.error("Error creating quiz:", error);
    return null;
  }
}

// Get quiz
export async function getQuiz(quizId) {
  try {
    const quizDoc = await getDoc(doc(db, "quizzes", quizId));
    if (quizDoc.exists()) {
      return { id: quizDoc.id, ...quizDoc.data() };
    }
    return null;
  } catch (error) {
    console.error("Error getting quiz:", error);
    return null;
  }
}

// Get quizzes for course
export async function getQuizzesForCourse(courseId) {
  try {
    const quizzesSnapshot = await getDocs(
      query(collection(db, "quizzes"), where("courseId", "==", courseId))
    );

    return quizzesSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error getting quizzes:", error);
    return [];
  }
}

// Submit quiz attempt
export async function submitQuizAttempt(studentId, quizId, answers) {
  try {
    const quiz = await getQuiz(quizId);
    if (!quiz) return null;

    // Calculate score
    let score = 0;
    const results = [];

    quiz.questions.forEach((question, index) => {
      const studentAnswer = answers[index];
      const isCorrect = studentAnswer === question.correctAnswer;
      
      if (isCorrect) {
        score += question.points || (quiz.totalPoints / quiz.questions.length);
      }

      results.push({
        questionId: index,
        question: question.question,
        studentAnswer: studentAnswer,
        correctAnswer: question.correctAnswer,
        isCorrect: isCorrect,
        points: isCorrect ? (question.points || (quiz.totalPoints / quiz.questions.length)) : 0
      });
    });

    // Round score
    score = Math.round(score);

    // Check if passed
    const passed = score >= quiz.passingScore;

    // Save attempt
    const attempt = await addDoc(collection(db, "quiz_attempts"), {
      studentId: studentId,
      quizId: quizId,
      score: score,
      totalPoints: quiz.totalPoints,
      passed: passed,
      results: results,
      attemptedAt: new Date().toISOString()
    });

    // Award badge if passed
    if (passed) {
      // Import gamification module and award badge
      // await awardBadge(studentId, "perfect_score");
    }

    return {
      id: attempt.id,
      score: score,
      totalPoints: quiz.totalPoints,
      passed: passed,
      results: results
    };
  } catch (error) {
    console.error("Error submitting quiz:", error);
    return null;
  }
}

// Get quiz attempts for student
export async function getStudentQuizAttempts(studentId, quizId = null) {
  try {
    let q;
    if (quizId) {
      q = query(
        collection(db, "quiz_attempts"),
        where("studentId", "==", studentId),
        where("quizId", "==", quizId)
      );
    } else {
      q = query(
        collection(db, "quiz_attempts"),
        where("studentId", "==", studentId)
      );
    }

    const attemptsSnapshot = await getDocs(q);
    return attemptsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error getting quiz attempts:", error);
    return [];
  }
}

// Get quiz statistics
export async function getQuizStatistics(quizId) {
  try {
    const attemptsSnapshot = await getDocs(
      query(collection(db, "quiz_attempts"), where("quizId", "==", quizId))
    );

    const attempts = attemptsSnapshot.docs.map(doc => doc.data());

    if (attempts.length === 0) {
      return {
        totalAttempts: 0,
        averageScore: 0,
        passRate: 0,
        highestScore: 0,
        lowestScore: 0
      };
    }

    const scores = attempts.map(a => a.score);
    const passedCount = attempts.filter(a => a.passed).length;

    return {
      totalAttempts: attempts.length,
      averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      passRate: Math.round((passedCount / attempts.length) * 100),
      highestScore: Math.max(...scores),
      lowestScore: Math.min(...scores)
    };
  } catch (error) {
    console.error("Error getting quiz statistics:", error);
    return null;
  }
}

// Delete quiz
export async function deleteQuiz(quizId) {
  try {
    await deleteDoc(doc(db, "quizzes", quizId));
    return true;
  } catch (error) {
    console.error("Error deleting quiz:", error);
    return false;
  }
}
