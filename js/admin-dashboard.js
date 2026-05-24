import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut, createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  getDoc,
  setDoc,
  query,
  where,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-app.js";
import { getAuth, signOut as secondarySignOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { loadQuestionsFromJSON } from "./load-from-json.js";
import { initAdminAptitudeUI } from "./aptitude-admin.js";
import { initSettings } from "./settings.js";

let currentUser = null;

// Auto-load questions on first admin login
async function ensureQuestionsLoaded() {
  try {
    const snapshot = await getDocs(collection(db, 'aptitude_questions'));
    if (snapshot.empty) {
      console.log('No questions found. Auto-loading from JSON...');
      await loadQuestionsFromJSON(db);
    } else {
      console.log(`✅ Questions already loaded: ${snapshot.size} questions found`);
    }
  } catch (error) {
    console.error('Error checking questions:', error);
  }
}

// Make loadQuestionsFromJSON available globally
window.loadQuestionsFromJSON = () => loadQuestionsFromJSON(db);

// Check if user is admin
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "admin") {
    alert("Access denied. Admin only.");
    await signOut(auth);
    window.location.href = "../index.html";
    return;
  }

  currentUser = user;
  document.getElementById("admin-name").textContent = userDoc.data().name;
  
  // Auto-load questions if not already loaded
  await ensureQuestionsLoaded();
  
  loadDashboardData();
});

// Logout
document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "../index.html";
});

// Navigation
document.querySelectorAll(".nav-link").forEach(link => {
  link.addEventListener("click", (e) => {
    e.preventDefault();
    
    // Remove active class from all links
    document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
    link.classList.add("active");

    // Hide all sections
    document.querySelectorAll(".content-section").forEach(section => {
      section.classList.remove("active");
    });

    // Show selected section
    const sectionId = link.getAttribute("data-section");
    document.getElementById(sectionId).classList.add("active");

    // Load data for specific sections
    if (sectionId === "users") loadUsers();
    else if (sectionId === "grades") loadGrades();
    else if (sectionId === "courses") loadCourses();
    else if (sectionId === "skills") loadSkills();
    else if (sectionId === "aptitude") initAdminAptitudeUI(db, auth, currentUser);
    else if (sectionId === "analytics") loadAnalytics();
    else if (sectionId === "settings") initSettings(currentUser, "admin");
    else if (sectionId === "create-staff") initCreateStaff();
  });
});

// Load Dashboard Data
async function loadDashboardData() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const users = usersSnapshot.docs.map(doc => doc.data());

    const totalUsers = users.length;
    const students = users.filter(u => u.role === "student").length;
    const trainers = users.filter(u => u.role === "trainer").length;
    const employers = users.filter(u => u.role === "employer").length;

    document.getElementById("total-users").textContent = totalUsers;
    document.getElementById("total-students").textContent = students;
    document.getElementById("total-trainers").textContent = trainers;
    document.getElementById("total-employers").textContent = employers;
  } catch (error) {
    console.error("Error loading dashboard data:", error);
  }
}

// Load Users
async function loadUsers() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const tbody = document.getElementById("users-table-body");
    tbody.innerHTML = "";

    if (usersSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #999;">No users found</td></tr>';
      return;
    }

    usersSnapshot.forEach(doc => {
      const user = doc.data();
      const createdDate = new Date(user.createdAt).toLocaleDateString();
      
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${user.name}</td>
        <td>${user.email}</td>
        <td><span style="background-color: #3498db; color: white; padding: 5px 10px; border-radius: 3px;">${user.role}</span></td>
        <td>${createdDate}</td>
        <td>
          <button class="btn btn-danger" onclick="deleteUser('${doc.id}')">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading users:", error);
    alert("Error loading users: " + error.message);
  }
}

// Delete User
window.deleteUser = async (userId) => {
  if (confirm("Are you sure you want to delete this user?")) {
    try {
      await deleteDoc(doc(db, "users", userId));
      alert("User deleted successfully");
      loadUsers();
      loadDashboardData();
    } catch (error) {
      alert("Error deleting user: " + error.message);
    }
  }
};

// Load Grades
async function loadGrades() {
  try {
    const gradesSnapshot = await getDocs(collection(db, "grades"));
    const tbody = document.getElementById("grades-table-body");
    tbody.innerHTML = "";

    if (gradesSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: #999;">No grades found</td></tr>';
      return;
    }

    gradesSnapshot.forEach(doc => {
      const grade = doc.data();
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${grade.name}</td>
        <td>${grade.description}</td>
        <td>
          <button class="btn btn-danger" onclick="deleteGrade('${doc.id}')">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading grades:", error);
  }
}

// Add Grade
document.getElementById("add-grade-btn").addEventListener("click", async () => {
  const name = document.getElementById("grade-name").value;
  const description = document.getElementById("grade-description").value;

  if (!name) {
    alert("Please enter grade name");
    return;
  }

  try {
    await addDoc(collection(db, "grades"), {
      name: name,
      description: description,
      createdAt: new Date().toISOString()
    });

    alert("Grade added successfully");
    document.getElementById("grade-name").value = "";
    document.getElementById("grade-description").value = "";
    loadGrades();
  } catch (error) {
    alert("Error adding grade: " + error.message);
  }
});

// Delete Grade
window.deleteGrade = async (gradeId) => {
  if (confirm("Are you sure you want to delete this grade?")) {
    try {
      await deleteDoc(doc(db, "grades", gradeId));
      alert("Grade deleted successfully");
      loadGrades();
    } catch (error) {
      alert("Error deleting grade: " + error.message);
    }
  }
};

// Load Courses
async function loadCourses() {
  try {
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const tbody = document.getElementById("courses-table-body");
    tbody.innerHTML = "";

    if (coursesSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No courses found</td></tr>';
      return;
    }

    coursesSnapshot.forEach(doc => {
      const course = doc.data();
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${course.name}</td>
        <td>${course.description}</td>
        <td>${course.duration} hours</td>
        <td>
          <button class="btn btn-danger" onclick="deleteCourse('${doc.id}')">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading courses:", error);
  }
}

// Add Course
document.getElementById("add-course-btn").addEventListener("click", async () => {
  const name = document.getElementById("course-name").value;
  const description = document.getElementById("course-description").value;
  const duration = document.getElementById("course-duration").value;

  if (!name || !duration) {
    alert("Please fill all required fields");
    return;
  }

  try {
    await addDoc(collection(db, "courses"), {
      name: name,
      description: description,
      duration: parseInt(duration),
      createdAt: new Date().toISOString()
    });

    alert("Course added successfully");
    document.getElementById("course-name").value = "";
    document.getElementById("course-description").value = "";
    document.getElementById("course-duration").value = "";
    loadCourses();
  } catch (error) {
    alert("Error adding course: " + error.message);
  }
});

// Delete Course
window.deleteCourse = async (courseId) => {
  if (confirm("Are you sure you want to delete this course?")) {
    try {
      await deleteDoc(doc(db, "courses", courseId));
      alert("Course deleted successfully");
      loadCourses();
    } catch (error) {
      alert("Error deleting course: " + error.message);
    }
  }
};

// Load Skills
async function loadSkills() {
  try {
    const skillsSnapshot = await getDocs(collection(db, "skills"));
    const tbody = document.getElementById("skills-table-body");
    tbody.innerHTML = "";

    if (skillsSnapshot.empty) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No skills found</td></tr>';
      return;
    }

    skillsSnapshot.forEach(doc => {
      const skill = doc.data();
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${skill.name}</td>
        <td>${skill.level}</td>
        <td>${skill.description}</td>
        <td>
          <button class="btn btn-danger" onclick="deleteSkill('${doc.id}')">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading skills:", error);
  }
}

// Add Skill
document.getElementById("add-skill-btn").addEventListener("click", async () => {
  const name = document.getElementById("skill-name").value;
  const level = document.getElementById("skill-level").value;
  const description = document.getElementById("skill-description").value;

  if (!name) {
    alert("Please enter skill name");
    return;
  }

  try {
    await addDoc(collection(db, "skills"), {
      name: name,
      level: level,
      description: description,
      createdAt: new Date().toISOString()
    });

    alert("Skill added successfully");
    document.getElementById("skill-name").value = "";
    document.getElementById("skill-description").value = "";
    loadSkills();
  } catch (error) {
    alert("Error adding skill: " + error.message);
  }
});

// Delete Skill
window.deleteSkill = async (skillId) => {
  if (confirm("Are you sure you want to delete this skill?")) {
    try {
      await deleteDoc(doc(db, "skills", skillId));
      alert("Skill deleted successfully");
      loadSkills();
    } catch (error) {
      alert("Error deleting skill: " + error.message);
    }
  }
};

// Load Analytics
async function loadAnalytics() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const skillsSnapshot = await getDocs(collection(db, "skills"));

    const users = usersSnapshot.docs.map(doc => doc.data());

    document.getElementById("analytics-total-users").textContent = users.length;
    document.getElementById("analytics-students").textContent = users.filter(u => u.role === "student").length;
    document.getElementById("analytics-trainers").textContent = users.filter(u => u.role === "trainer").length;
    document.getElementById("analytics-employers").textContent = users.filter(u => u.role === "employer").length;
    document.getElementById("analytics-courses").textContent = coursesSnapshot.size;
    document.getElementById("analytics-skills").textContent = skillsSnapshot.size;
  } catch (error) {
    console.error("Error loading analytics:", error);
  }
}

// ===== CREATE STAFF =====

// Secondary Firebase app — used ONLY for creating new accounts.
// This prevents signing out the current admin when createUserWithEmailAndPassword is called.
let _secondaryApp = null;
let _secondaryAuth = null;

function getSecondaryAuth() {
  if (_secondaryAuth) return _secondaryAuth;

  // Re-use the same Firebase config from the primary app
  const config = {
    apiKey:            "AIzaSyA9vfRP_mpdDpoVMtM5u8exex3iuD8V6C8",
    authDomain:        "aionskill.firebaseapp.com",
    projectId:         "aionskill",
    storageBucket:     "aionskill.firebasestorage.app",
    messagingSenderId: "712563695819",
    appId:             "1:712563695819:web:132c377c67808d0dd83b4e"
  };

  _secondaryApp  = initializeApp(config, "secondary");
  _secondaryAuth = getAuth(_secondaryApp);
  return _secondaryAuth;
}

// Wire buttons once — guard against double-binding on re-navigation
let _staffSectionInitialized = false;

function initCreateStaff() {
  if (_staffSectionInitialized) return;
  _staffSectionInitialized = true;

  // --- Create staff account ---
  document.getElementById("create-staff-btn").addEventListener("click", async () => {
    const name     = document.getElementById("staff-name").value.trim();
    const email    = document.getElementById("staff-email").value.trim();
    const password = document.getElementById("staff-password").value;
    const role     = document.getElementById("staff-role").value;
    const msg      = document.getElementById("staff-msg");

    // Validation
    if (!name)              { showStaffMsg(msg, "Name is required.", "error"); return; }
    if (!email || !email.includes("@")) { showStaffMsg(msg, "Valid email is required.", "error"); return; }
    if (!password || password.length < 6) { showStaffMsg(msg, "Password must be at least 6 characters.", "error"); return; }
    if (!role)              { showStaffMsg(msg, "Please select a role.", "error"); return; }

    const btn = document.getElementById("create-staff-btn");
    btn.disabled = true;
    showStaffMsg(msg, "Creating account...", "info");

    try {
      // Use secondary auth so the admin stays logged in
      const secondaryAuth = getSecondaryAuth();
      const credential = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      const newUid = credential.user.uid;

      // Sign out of secondary app immediately — we only needed the UID
      await secondarySignOut(secondaryAuth);

      // Save user doc in Firestore using the new user's UID as document ID
      await setDoc(doc(db, "users", newUid), {
        uid:       newUid,
        name:      name,
        email:     email,
        role:      role,
        createdAt: new Date().toISOString(),
        status:    "active",
        createdBy: currentUser.uid
      });

      // Clear form
      document.getElementById("staff-name").value     = "";
      document.getElementById("staff-email").value    = "";
      document.getElementById("staff-password").value = "";
      document.getElementById("staff-role").value     = "";

      showStaffMsg(msg, `✅ ${capitalize(role)} account created for ${email}`, "success");
      loadDashboardData();

    } catch (err) {
      let message = err.message;
      if (err.code === "auth/email-already-in-use") message = "This email is already registered.";
      if (err.code === "auth/weak-password")        message = "Password is too weak.";
      if (err.code === "auth/invalid-email")        message = "Invalid email format.";
      showStaffMsg(msg, "Error: " + message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  // --- Change any user's role ---
  document.getElementById("change-user-role-btn").addEventListener("click", async () => {
    const email   = document.getElementById("role-change-email").value.trim().toLowerCase();
    const newRole = document.getElementById("role-change-new-role").value;
    const msg     = document.getElementById("role-change-msg");

    if (!email)   { showStaffMsg(msg, "Enter the user's email.", "error"); return; }
    if (!newRole) { showStaffMsg(msg, "Select a new role.", "error"); return; }

    showStaffMsg(msg, "Searching...", "info");

    try {
      // Find user by email field in Firestore
      const snap = await getDocs(query(collection(db, "users"), where("email", "==", email)));

      if (snap.empty) {
        showStaffMsg(msg, "No user found with that email.", "error");
        return;
      }

      // Guard: don't let admin demote themselves
      const targetDoc = snap.docs[0];
      if (targetDoc.id === currentUser.uid) {
        showStaffMsg(msg, "You cannot change your own role here. Use Settings.", "error");
        return;
      }

      const currentRole = targetDoc.data().role;
      if (currentRole === newRole) {
        showStaffMsg(msg, `User already has the role: ${capitalize(newRole)}.`, "error");
        return;
      }

      const confirmed = confirm(
        `Change ${targetDoc.data().name || email} from "${capitalize(currentRole)}" to "${capitalize(newRole)}"?`
      );
      if (!confirmed) { showStaffMsg(msg, "", "info"); return; }

      await updateDoc(doc(db, "users", targetDoc.id), { role: newRole });

      document.getElementById("role-change-email").value    = "";
      document.getElementById("role-change-new-role").value = "";
      showStaffMsg(msg, `✅ Role updated to ${capitalize(newRole)} for ${email}`, "success");
      loadDashboardData();

    } catch (err) {
      showStaffMsg(msg, "Error: " + err.message, "error");
    }
  });
}

function showStaffMsg(el, text, type) {
  if (!el) return;
  el.textContent = text;
  el.className = "settings-msg settings-msg-" + type;
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}
