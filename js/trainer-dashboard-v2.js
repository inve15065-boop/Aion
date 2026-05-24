import { auth, db } from "./firebase-config.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  getDoc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { 
  createQuiz, 
  getQuizzesForCourse, 
  getQuizStatistics,
  deleteQuiz 
} from "./quiz-system.js";
import { 
  createAssignment, 
  getAssignmentSubmissions, 
  gradeSubmission,
  deleteAssignment 
} from "./assignment-grading.js";
import { 
  uploadFile,
  addSkillWithMedia,
  addCourseWithMedia,
  validateFileType,
  validateFileSize
} from "./file-management.js";

let currentTrainerId = null;

// Initialize
document.addEventListener("DOMContentLoaded", async () => {
  await verifyTrainerAccess();
  await loadGrades();
  initializeEventListeners();
  await loadDashboardData();
});

// Verify access
async function verifyTrainerAccess() {
  return new Promise((resolve) => {
    auth.onAuthStateChanged(async (user) => {
      if (!user) {
        window.location.href = "../login.html";
        return;
      }

      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists() || userDoc.data().role !== "trainer") {
        window.location.href = "../login.html";
        return;
      }

      currentTrainerId = user.uid;
      document.getElementById("trainer-name").textContent = userDoc.data().name;
      resolve();
    });
  });
}

// Initialize listeners
function initializeEventListeners() {
  // Navigation
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const section = link.getAttribute("data-section");
      showSection(section);
      
      document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
      link.classList.add("active");
    });
  });

  // Logout
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", logout);
  }

  // Create course - WITH MEDIA
  const createCourseBtn = document.getElementById("create-course-btn");
  if (createCourseBtn) {
    createCourseBtn.addEventListener("click", createCourseWithMedia);
  }

  // Add skill - WITH MEDIA
  const addSkillBtn = document.getElementById("add-skill-btn");
  if (addSkillBtn) {
    addSkillBtn.addEventListener("click", addSkillWithMediaHandler);
  }

  // Create assessment
  const createAssessmentBtn = document.getElementById("create-assessment-btn");
  if (createAssessmentBtn) {
    createAssessmentBtn.addEventListener("click", createAssessment);
  }

  // Create quiz
  const createQuizBtn = document.getElementById("create-quiz-btn");
  if (createQuizBtn) {
    createQuizBtn.addEventListener("click", createNewQuiz);
  }

  // Create assignment
  const createAssignmentBtn = document.getElementById("create-assignment-btn");
  if (createAssignmentBtn) {
    createAssignmentBtn.addEventListener("click", createNewAssignment);
  }

  // Grade modal
  const closeGradeModal = document.getElementById("close-grade-modal");
  if (closeGradeModal) {
    closeGradeModal.addEventListener("click", () => {
      document.getElementById("gradeModal").classList.remove("active");
    });
  }

  const submitGradeBtn = document.getElementById("submit-grade-btn");
  if (submitGradeBtn) {
    submitGradeBtn.addEventListener("click", submitGrade);
  }

  // Student filter
  const studentCourseFilter = document.getElementById("student-course-filter");
  if (studentCourseFilter) {
    studentCourseFilter.addEventListener("change", (e) => {
      loadStudents(e.target.value);
    });
  }
}

// Show section
function showSection(sectionId) {
  document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
  const section = document.getElementById(sectionId);
  if (section) {
    section.classList.add("active");
    
    if (sectionId === "courses") loadCourses();
    if (sectionId === "skills") loadSkills();
    if (sectionId === "assessments") loadAssessments();
    if (sectionId === "students") loadStudents();
    if (sectionId === "quizzes") loadQuizzes();
    if (sectionId === "assignments") loadAssignments();
  }
}

// Load dashboard
async function loadDashboardData() {
  try {
    const coursesSnapshot = await getDocs(
      query(collection(db, "courses"), where("trainerId", "==", currentTrainerId))
    );
    document.getElementById("courses-count").textContent = coursesSnapshot.size;

    const skillsSnapshot = await getDocs(
      query(collection(db, "skills"), where("trainerId", "==", currentTrainerId))
    );
    document.getElementById("skills-count").textContent = skillsSnapshot.size;

    let studentCount = 0;
    for (const courseDoc of coursesSnapshot.docs) {
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("courseId", "==", courseDoc.id))
      );
      studentCount += enrollmentsSnapshot.size;
    }
    document.getElementById("students-count").textContent = studentCount;

    const assessmentsSnapshot = await getDocs(
      query(collection(db, "assessments"), where("trainerId", "==", currentTrainerId))
    );
    document.getElementById("assessments-count").textContent = assessmentsSnapshot.size;

    populateCourseSelects(coursesSnapshot);
  } catch (error) {
    console.error("Error loading dashboard:", error);
  }
}

// Populate course selects
async function populateCourseSelects(coursesSnapshot) {
  const courseSelects = [
    "skill-course",
    "assessment-course",
    "student-course-filter",
    "quiz-course",
    "assignment-course"
  ];

  const courses = coursesSnapshot.docs.map(doc => ({
    id: doc.id,
    name: doc.data().name
  }));

  courseSelects.forEach(selectId => {
    const select = document.getElementById(selectId);
    if (select) {
      select.innerHTML = '<option value="">Select a course</option>';
      courses.forEach(course => {
        const option = document.createElement("option");
        option.value = course.id;
        option.textContent = course.name;
        select.appendChild(option);
      });
    }
  });
}

// Load grades
async function loadGrades() {
  try {
    const gradesSnapshot = await getDocs(collection(db, "grades"));
    const gradeSelect = document.getElementById("course-grade");
    
    if (gradeSelect) {
      gradeSelect.innerHTML = '<option value="">Select a grade</option>';
      gradesSnapshot.forEach(doc => {
        const option = document.createElement("option");
        option.value = doc.id;
        option.textContent = doc.data().name;
        gradeSelec