import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  deleteDoc, 
  doc, 
  getDoc,
  query,
  where,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { initStudentAptitudeUI } from "./aptitude-student.js";
import { initSettings } from "./settings.js";
import { uploadImageToCloudinary, validateImageFile } from "./cloudinary-upload.js";

let currentUser = null;
let selectedCourseId = null;
let selectedSkillPhoto = null;

// Check if user is student
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "student") {
    alert("Access denied. Students only.");
    await signOut(auth);
    window.location.href = "../index.html";
    return;
  }

  currentUser = user;
  document.getElementById("student-name").textContent = userDoc.data().name;
  loadDashboardData();
  loadEnrolledCourses();
  loadAvailableCourses();
  loadSkills();
  loadCertificates();
  loadGrades();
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
    
    document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
    link.classList.add("active");

    document.querySelectorAll(".content-section").forEach(section => {
      section.classList.remove("active");
    });

    const sectionId = link.getAttribute("data-section");
    document.getElementById(sectionId).classList.add("active");

    if (sectionId === "courses") loadEnrolledCourses();
    else if (sectionId === "enroll") loadAvailableCourses();
    else if (sectionId === "skills") loadSkills();
    else if (sectionId === "certificates") loadCertificates();
    else if (sectionId === "aptitude") initStudentAptitudeUI(db, auth, currentUser);
    else if (sectionId === "opportunities") loadOpportunities();
    else if (sectionId === "settings") initSettings(currentUser, "student");
  });
});

// Load Dashboard Data
async function loadDashboardData() {
  try {
    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", currentUser.uid))
    );
    const studentSkillsSnapshot = await getDocs(
      query(collection(db, "student_skills"), where("userId", "==", currentUser.uid))
    );
    const certificatesSnapshot = await getDocs(
      query(collection(db, "certificates"), where("userId", "==", currentUser.uid))
    );

    document.getElementById("enrolled-count").textContent = enrollmentsSnapshot.size;
    document.getElementById("skills-count").textContent = studentSkillsSnapshot.size;
    document.getElementById("certificates-count").textContent = certificatesSnapshot.size;

    // Calculate overall progress
    if (enrollmentsSnapshot.size > 0) {
      let totalProgress = 0;
      enrollmentsSnapshot.forEach(doc => {
        totalProgress += doc.data().progress || 0;
      });
      const avgProgress = Math.round(totalProgress / enrollmentsSnapshot.size);
      document.getElementById("overall-progress").textContent = avgProgress + "%";
    }
  } catch (error) {
    console.error("Error loading dashboard data:", error);
  }
}

// Load Enrolled Courses
async function loadEnrolledCourses() {
  try {
    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", currentUser.uid))
    );

    const container = document.getElementById("enrolled-courses-list");
    container.innerHTML = "";

    if (enrollmentsSnapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <p>You haven't enrolled in any courses yet.</p>
          <p>Go to "Enroll Course" to get started!</p>
        </div>
      `;
      return;
    }

    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const courseDoc = await getDoc(doc(db, "courses", enrollment.courseId));
      
      if (courseDoc.exists()) {
        const course = courseDoc.data();
        const progress = enrollment.progress || 0;
        const completed = enrollment.completedAt ? true : false;

        const courseCard = document.createElement("div");
        courseCard.className = "course-card";
        courseCard.innerHTML = `
          <h3>${course.name}</h3>
          <p>${course.description}</p>
          <p><strong>Duration:</strong> ${course.duration} hours</p>
          <p><strong>Status:</strong> ${completed ? "✅ Completed" : "🔄 In Progress"}</p>
          <div class="progress-bar">
            <div class="progress-fill" style="width: ${progress}%"></div>
          </div>
          <p style="font-size: 12px; color: #7f8c8d;">Progress: ${progress}%</p>
          ${!completed ? `<button class="btn" onclick="updateProgress('${enrollmentDoc.id}', ${progress})">Update Progress</button>` : ""}
          <button class="btn btn-danger" onclick="unenrollCourse('${enrollmentDoc.id}')">Unenroll</button>
        `;
        container.appendChild(courseCard);
      }
    }
  } catch (error) {
    console.error("Error loading enrolled courses:", error);
  }
}

// Load Available Courses
async function loadAvailableCourses() {
  try {
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", currentUser.uid))
    );

    const enrolledCourseIds = new Set(
      enrollmentsSnapshot.docs.map(doc => doc.data().courseId)
    );

    const container = document.getElementById("available-courses-list");
    container.innerHTML = "";

    if (coursesSnapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No courses available yet.</p>
          <p>Check back later!</p>
        </div>
      `;
      return;
    }

    coursesSnapshot.forEach(courseDoc => {
      const course = courseDoc.data();
      const isEnrolled = enrolledCourseIds.has(courseDoc.id);

      const courseCard = document.createElement("div");
      courseCard.className = "course-card";
      courseCard.innerHTML = `
        <h3>${course.name}</h3>
        <p>${course.description}</p>
        <p><strong>Duration:</strong> ${course.duration} hours</p>
        ${isEnrolled ? 
          `<p style="color: #27ae60;"><strong>✅ Already Enrolled</strong></p>` :
          `<button class="btn btn-success" onclick="openEnrollModal('${courseDoc.id}', '${course.name}', '${course.description}', ${course.duration})">Enroll Now</button>`
        }
      `;
      container.appendChild(courseCard);
    });
  } catch (error) {
    console.error("Error loading available courses:", error);
  }
}

// Open Enroll Modal
window.openEnrollModal = (courseId, courseName, courseDescription, duration) => {
  selectedCourseId = courseId;
  document.getElementById("modal-course-name").textContent = courseName;
  document.getElementById("modal-course-description").textContent = courseDescription;
  document.getElementById("modal-course-duration").textContent = duration;
  document.getElementById("enrollModal").classList.add("active");
};

// Close Modal
document.getElementById("close-modal-btn").addEventListener("click", () => {
  document.getElementById("enrollModal").classList.remove("active");
  selectedCourseId = null;
});

// Confirm Enrollment
document.getElementById("confirm-enroll-btn").addEventListener("click", async () => {
  if (!selectedCourseId) return;

  try {
    await addDoc(collection(db, "enrollments"), {
      userId: currentUser.uid,
      courseId: selectedCourseId,
      enrolledAt: new Date().toISOString(),
      completedAt: null,
      progress: 0
    });

    alert("Successfully enrolled in course!");
    document.getElementById("enrollModal").classList.remove("active");
    selectedCourseId = null;
    loadDashboardData();
    loadEnrolledCourses();
    loadAvailableCourses();
  } catch (error) {
    alert("Error enrolling in course: " + error.message);
  }
});

// Update Progress
window.updateProgress = async (enrollmentId, currentProgress) => {
  const newProgress = prompt(`Enter new progress (0-100). Current: ${currentProgress}%`);
  
  if (newProgress === null) return;
  
  const progress = parseInt(newProgress);
  if (isNaN(progress) || progress < 0 || progress > 100) {
    alert("Please enter a valid number between 0 and 100");
    return;
  }

  try {
    const enrollmentRef = doc(db, "enrollments", enrollmentId);
    
    // If progress is 100, mark as completed
    if (progress === 100) {
      await updateDoc(enrollmentRef, {
        progress: progress,
        completedAt: new Date().toISOString()
      });
      
      // Create certificate
      const enrollmentDoc = await getDoc(enrollmentRef);
      const enrollment = enrollmentDoc.data();
      const courseDoc = await getDoc(doc(db, "courses", enrollment.courseId));
      const course = courseDoc.data();

      await addDoc(collection(db, "certificates"), {
        userId: currentUser.uid,
        courseId: enrollment.courseId,
        courseName: course.name,
        earnedAt: new Date().toISOString()
      });

      alert("🎉 Congratulations! You completed the course and earned a certificate!");
    } else {
      await updateDoc(enrollmentRef, {
        progress: progress
      });
      alert("Progress updated!");
    }

    loadDashboardData();
    loadEnrolledCourses();
    loadCertificates();
  } catch (error) {
    alert("Error updating progress: " + error.message);
  }
};

// Unenroll Course
window.unenrollCourse = async (enrollmentId) => {
  if (confirm("Are you sure you want to unenroll from this course?")) {
    try {
      await deleteDoc(doc(db, "enrollments", enrollmentId));
      alert("Unenrolled from course");
      loadDashboardData();
      loadEnrolledCourses();
      loadAvailableCourses();
    } catch (error) {
      alert("Error unenrolling: " + error.message);
    }
  }
};

// Load Skills — course-earned + student self-reported
async function loadSkills() {
  loadCourseSkills();
  loadStudentSkills();
}

// Course-earned skills (read-only, derived from enrollments)
async function loadCourseSkills() {
  const container = document.getElementById("course-skills-list");
  container.innerHTML = "<p style='color:var(--text-light);font-size:13px;'>Loading...</p>";

  try {
    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", currentUser.uid))
    );

    if (enrollmentsSnapshot.empty) {
      container.innerHTML = `<div class="empty-state"><p>Enroll in courses to earn skills.</p></div>`;
      return;
    }

    const skillsMap = new Map();

    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const skillsSnapshot = await getDocs(
        query(collection(db, "skills"), where("courseId", "==", enrollment.courseId))
      );
      skillsSnapshot.forEach(skillDoc => {
        const skill = skillDoc.data();
        if (!skillsMap.has(skill.name)) {
          skillsMap.set(skill.name, {
            level: skill.level,
            completed: !!enrollment.completedAt,
            coverImageUrl: skill.coverImageUrl || "",
            media: skill.media || {}
          });
        }
      });
    }

    if (skillsMap.size === 0) {
      container.innerHTML = `<div class="empty-state"><p>No skills associated with your courses yet.</p></div>`;
      return;
    }

    container.style.display = "grid";
    container.style.gridTemplateColumns = "repeat(auto-fill, minmax(200px, 1fr))";
    container.style.gap = "16px";
    container.innerHTML = "";

    skillsMap.forEach((data, name) => {
      const card = document.createElement("div");
      card.className = "photo-card";
      const imgHtml = data.coverImageUrl
        ? `<img src="${data.coverImageUrl}" class="photo-card-img" alt="${escHtml(name)}" />`
        : `<div class="photo-card-placeholder">🎓</div>`;
      card.innerHTML = `
        ${imgHtml}
        <div class="photo-card-body">
          <span class="photo-card-tag ${data.completed ? "photo-card-tag-done" : ""}">${data.completed ? "✅ Completed" : "🔄 In Progress"}</span>
          <h4 class="photo-card-title">${escHtml(name)}</h4>
          <p class="photo-card-meta">${data.level}</p>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Error loading course skills:", error);
    container.innerHTML = `<div class="empty-state"><p>Error loading skills.</p></div>`;
  }
}

// Cache for filtering without re-fetching
let _studentSkillsCache = [];

// Student self-reported skills
async function loadStudentSkills() {
  const container = document.getElementById("student-skills-list");
  container.innerHTML = "<p style='color:var(--text-light);font-size:13px;'>Loading...</p>";

  try {
    const snapshot = await getDocs(
      query(collection(db, "student_skills"), where("userId", "==", currentUser.uid))
    );

    _studentSkillsCache = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    updateSkillStats(_studentSkillsCache);
    renderStudentSkills(_studentSkillsCache);
  } catch (error) {
    console.error("Error loading student skills:", error);
    container.innerHTML = `<div class="empty-state"><p>Error loading skills.</p></div>`;
  }
}

function updateSkillStats(skills) {
  document.getElementById("stat-total").textContent = skills.length;
  document.getElementById("stat-expert").textContent = skills.filter(s => s.level === "Expert").length;
  document.getElementById("stat-advanced").textContent = skills.filter(s => s.level === "Advanced").length;
  document.getElementById("stat-intermediate").textContent = skills.filter(s => s.level === "Intermediate").length;
  document.getElementById("stat-beginner").textContent = skills.filter(s => s.level === "Beginner").length;
}

function levelClass(level) {
  return "level-" + (level || "").toLowerCase();
}

// Search + filter wiring
document.getElementById("skill-search").addEventListener("input", applySkillFilters);
document.getElementById("skill-filter-level").addEventListener("change", applySkillFilters);
document.getElementById("skill-filter-category").addEventListener("change", applySkillFilters);

function applySkillFilters() {
  const search = document.getElementById("skill-search").value.toLowerCase().trim();
  const level = document.getElementById("skill-filter-level").value;
  const category = document.getElementById("skill-filter-category").value;

  const filtered = _studentSkillsCache.filter(s => {
    const matchSearch = !search || s.name.toLowerCase().includes(search) || (s.description || "").toLowerCase().includes(search);
    const matchLevel = !level || s.level === level;
    const matchCat = !category || s.category === category;
    return matchSearch && matchLevel && matchCat;
  });

  renderStudentSkills(filtered);
}

// Toggle edit form
window.toggleSkillEdit = (skillId) => {
  const form = document.getElementById(`edit-form-${skillId}`);
  form.classList.toggle("open");
};

window.cancelSkillEdit = (skillId) => {
  document.getElementById(`edit-form-${skillId}`).classList.remove("open");
};

// Save edit
window.saveSkillEdit = async (skillId) => {
  const name = document.getElementById(`edit-name-${skillId}`).value.trim();
  const level = document.getElementById(`edit-level-${skillId}`).value;
  const category = document.getElementById(`edit-category-${skillId}`).value;
  const description = document.getElementById(`edit-desc-${skillId}`).value.trim();
  const proofUrl = document.getElementById(`edit-proof-${skillId}`).value.trim();

  if (!name) { alert("Skill name is required."); return; }
  if (proofUrl && !isValidUrl(proofUrl)) { alert("Proof URL is not valid."); return; }

  try {
    await updateDoc(doc(db, "student_skills", skillId), { name, level, category, description, proofUrl });
    loadStudentSkills();
  } catch (error) {
    alert("Error saving: " + error.message);
  }
};

// Delete student skill
window.deleteStudentSkill = async (skillId) => {
  if (!confirm("Remove this skill from your profile?")) return;
  try {
    await deleteDoc(doc(db, "student_skills", skillId));
    loadStudentSkills();
    loadDashboardData();
  } catch (error) {
    alert("Error removing skill: " + error.message);
  }
};

// Load job opportunities for students
let _allOpportunities = [];

async function loadOpportunities() {
  const grid = document.getElementById("opportunities-grid");
  grid.innerHTML = "<p style='color:var(--text-light);font-size:13px;'>Loading...</p>";

  try {
    const snap = await getDocs(
      query(collection(db, "jobs"), where("status", "==", "open"))
    );

    _allOpportunities = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderOpportunities(_allOpportunities);

    // Wire search + filter
    document.getElementById("opp-search").oninput = filterOpportunities;
    document.getElementById("opp-filter-type").onchange = filterOpportunities;
  } catch (err) {
    console.error("Error loading opportunities:", err);
    grid.innerHTML = `<div class="empty-state"><p>Error loading opportunities.</p></div>`;
  }
}

function filterOpportunities() {
  const search = document.getElementById("opp-search").value.toLowerCase().trim();
  const type = document.getElementById("opp-filter-type").value;
  const filtered = _allOpportunities.filter(j => {
    const matchSearch = !search ||
      j.title.toLowerCase().includes(search) ||
      (j.requiredSkills || []).some(s => s.toLowerCase().includes(search));
    const matchType = !type || j.jobType === type;
    return matchSearch && matchType;
  });
  renderOpportunities(filtered);
}

function renderOpportunities(jobs) {
  const grid = document.getElementById("opportunities-grid");
  grid.innerHTML = "";

  if (jobs.length === 0) {
    grid.innerHTML = `<div class="empty-state"><p>No opportunities match your search.</p></div>`;
    return;
  }

  jobs.forEach(job => {
    const card = document.createElement("div");
    card.className = "photo-card";

    const imgHtml = job.coverImageUrl
      ? `<img src="${job.coverImageUrl}" class="photo-card-img" alt="${escHtml(job.title)}" />`
      : `<div class="photo-card-placeholder">💼</div>`;

    const posted = job.postedAt ? new Date(job.postedAt).toLocaleDateString() : "";

    card.innerHTML = `
      ${imgHtml}
      <div class="photo-card-body">
        <span class="photo-card-tag">${job.jobType || "Job"}</span>
        <h4 class="photo-card-title">${escHtml(job.title)}</h4>
        <p class="photo-card-meta">📍 ${escHtml(job.location)}</p>
        <p class="photo-card-meta">💰 ${escHtml(job.salary)}</p>
        <p class="photo-card-meta" style="font-size:11px;opacity:0.7;">🎯 ${(job.requiredSkills || []).map(s => escHtml(s)).join(", ")}</p>
        ${posted ? `<p class="photo-card-meta" style="font-size:11px;opacity:0.5;">📅 ${posted}</p>` : ""}
        <button class="btn btn-success" style="margin-top:10px;width:100%;" onclick="applyToJob('${job.id}', '${escHtml(job.title)}')">Apply Now</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

window.applyToJob = async (jobId, jobTitle) => {
  if (!confirm(`Apply for "${jobTitle}"?`)) return;
  try {
    // Check if already applied
    const existing = await getDocs(
      query(collection(db, "applications"), where("jobId", "==", jobId), where("studentId", "==", currentUser.uid))
    );
    if (!existing.empty) { alert("You already applied for this job."); return; }

    await addDoc(collection(db, "applications"), {
      jobId,
      studentId: currentUser.uid,
      status: "pending",
      appliedAt: new Date().toISOString()
    });
    alert("✅ Application submitted!");
  } catch (err) {
    alert("Error applying: " + err.message);
  }
};

function escHtml(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function isValidUrl(str) {
  try { new URL(str); return true; } catch { return false; }
}



// Download Professional Certificate
window.downloadCertificate = async (courseName, earnedDate, certId) => {
  const { jsPDF } = window.jspdf;
  const userName = document.getElementById("student-name").textContent || "Student";
  
  // Create a temporary div for the certificate design
  const certDiv = document.createElement("div");
  certDiv.id = "temp-certificate";
  certDiv.style.width = "800px";
  certDiv.style.height = "600px";
  certDiv.style.position = "absolute";
  certDiv.style.left = "-9999px";
  certDiv.style.background = "linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)";
  certDiv.style.padding = "40px";
  certDiv.style.border = "10px solid #2c3e50";
  certDiv.style.boxSizing = "border-box";
  certDiv.style.fontFamily = "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif";
  certDiv.style.textAlign = "center";
  certDiv.innerHTML = `
    <div style="border: 3px solid #2c3e50; height: 100%; padding: 30px; box-sizing: border-box; background: white;">
      <h1 style="color: #2c3e50; margin: 0 0 10px 0; font-size: 36px; letter-spacing: 2px;">CERTIFICATE OF COMPLETION</h1>
      <p style="color: #7f8c8d; margin: 0 0 40px 0; font-size: 14px;">This certifies that</p>
      <h2 style="color: #3498db; margin: 0 0 30px 0; font-size: 32px; border-bottom: 2px solid #3498db; display: inline-block; padding-bottom: 10px;">${userName}</h2>
      <p style="color: #2c3e50; margin: 0 0 20px 0; font-size: 16px;">has successfully completed the course</p>
      <h3 style="color: #2c3e50; margin: 0 0 40px 0; font-size: 28px;">${courseName}</h3>
      <p style="color: #7f8c8d; margin: 0; font-size: 14px;">Earned on: ${earnedDate}</p>
      <div style="margin-top: 50px; display: flex; justify-content: space-around; align-items: center;">
        <div style="text-align: center;">
          <div style="width: 100px; height: 100px; border: 2px solid #2c3e50; border-radius: 50%; display: flex; align-items: center; justify-content: center; margin: 0 auto 10px auto; font-size: 30px;">🏆</div>
          <p style="color: #2c3e50; font-size: 12px; margin: 0;">AionSkill</p>
        </div>
        <div style="text-align: center;">
          <div style="width: 100px; height: 2px; background: #2c3e50; margin: 0 auto 10px auto;"></div>
          <p style="color: #2c3e50; font-size: 12px; margin: 0;">Signature</p>
        </div>
      </div>
      <p style="color: #95a5a6; margin-top: 30px; font-size: 10px;">Certificate ID: ${certId || "N/A"}</p>
    </div>
  `;
  document.body.appendChild(certDiv);

  try {
    const canvas = await html2canvas(certDiv, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [800, 600] });
    pdf.addImage(imgData, "PNG", 0, 0, 800, 600);
    pdf.save(`Certificate_${courseName.replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.pdf`);
  } catch (error) {
    console.error("Error generating certificate:", error);
    alert("Error generating certificate. Please try again.");
  } finally {
    document.body.removeChild(certDiv);
  }
};

// Also update loadCertificates to pass certId
async function loadCertificates() {
  try {
    const certificatesSnapshot = await getDocs(
      query(collection(db, "certificates"), where("userId", "==", currentUser.uid))
    );

    const container = document.getElementById("certificates-list");
    container.innerHTML = "";

    if (certificatesSnapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <p>You haven't earned any certificates yet.</p>
          <p>Complete courses to earn certificates!</p>
        </div>
      `;
      return;
    }

    certificatesSnapshot.forEach(certDoc => {
      const cert = certDoc.data();
      const earnedDate = new Date(cert.earnedAt).toLocaleDateString();

      const certCard = document.createElement("div");
      certCard.className = "certificate-card";
      certCard.style.background = "linear-gradient(135deg, #667eea 0%, #764ba2 100%)";
      certCard.style.color = "white";
      certCard.style.padding = "24px";
      certCard.style.borderRadius = "12px";
      certCard.style.boxShadow = "0 4px 12px rgba(0,0,0,0.15)";
      certCard.style.marginBottom = "16px";
      certCard.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;">
          <div style="flex:1;">
            <div style="font-size:48px;margin-bottom:12px;">🏆</div>
            <h3 style="margin:0 0 8px 0;font-size:22px;">${cert.courseName}</h3>
            <p style="margin:0;opacity:0.9;font-size:14px;">Earned on: ${earnedDate}</p>
          </div>
          <button class="btn" style="background:white;color:#667eea;border:none;padding:10px 20px;border-radius:8px;cursor:pointer;font-weight:bold;" onclick="downloadCertificate('${cert.courseName}', '${earnedDate}', '${certDoc.id}')">Download PDF</button>
        </div>
      `;
      container.appendChild(certCard);
    });
  } catch (error) {
    console.error("Error loading certificates:", error);
  }
}

// Photo Preview
const skillPhotoInput = document.getElementById("skill-photo-input");
const skillPhotoPreview = document.getElementById("skill-photo-preview");
if (skillPhotoInput) {
  skillPhotoInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      selectedSkillPhoto = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev) => {
        skillPhotoPreview.innerHTML = `<img src="${ev.target.result}" style="max-width:200px;max-height:200px;border-radius:8px;border:1px solid #ddd;">`;
      };
      reader.readAsDataURL(selectedSkillPhoto);
    } else {
      selectedSkillPhoto = null;
      skillPhotoPreview.innerHTML = "";
    }
  });
}

// Add student skill
document.getElementById("add-skill-btn").addEventListener("click", async () => {
  const name = document.getElementById("skill-name-input").value.trim();
  const level = document.getElementById("skill-level-input").value;
  const category = document.getElementById("skill-category-input").value;
  const description = document.getElementById("skill-desc-input").value.trim();
  const proofUrl = document.getElementById("skill-proof-input").value.trim();
  const msg = document.getElementById("skill-form-msg");

  if (!name) { msg.textContent = "Skill name is required."; msg.style.color = "var(--accent)"; return; }
  if (!level) { msg.textContent = "Please select a proficiency level."; msg.style.color = "var(--accent)"; return; }
  if (proofUrl && !isValidUrl(proofUrl)) { msg.textContent = "Proof URL is not valid."; msg.style.color = "var(--accent)"; return; }

  // Duplicate check
  const duplicate = _studentSkillsCache.find(s => s.name.toLowerCase() === name.toLowerCase());
  if (duplicate) { msg.textContent = "You already have this skill."; msg.style.color = "var(--accent)"; return; }

  msg.textContent = "Saving...";
  msg.style.color = "var(--text-light)";

  try {
    let photoUrl = null;
    if (selectedSkillPhoto) {
      validateImageFile(selectedSkillPhoto);
      photoUrl = await uploadImageToCloudinary(selectedSkillPhoto, "student_skills");
    }

    await addDoc(collection(db, "student_skills"), {
      userId: currentUser.uid,
      name,
      level,
      category,
      description,
      proofUrl,
      photoUrl,
      createdAt: new Date().toISOString()
    });

    document.getElementById("skill-name-input").value = "";
    document.getElementById("skill-level-input").value = "";
    document.getElementById("skill-category-input").value = "Technical";
    document.getElementById("skill-desc-input").value = "";
    document.getElementById("skill-proof-input").value = "";
    document.getElementById("skill-photo-input").value = "";
    selectedSkillPhoto = null;
    skillPhotoPreview.innerHTML = "";
    msg.textContent = "✅ Skill added!";
    msg.style.color = "var(--primary)";
    setTimeout(() => { msg.textContent = ""; }, 3000);

    loadStudentSkills();
    loadDashboardData();
  } catch (error) {
    msg.textContent = "Error: " + error.message;
    msg.style.color = "var(--accent)";
  }
});

// Update renderStudentSkills to display photo
function renderStudentSkills(skills) {
  const container = document.getElementById("student-skills-list");

  if (skills.length === 0) {
    container.innerHTML = `<div class="empty-state"><p>No skills match your filter.</p></div>`;
    return;
  }

  container.innerHTML = "";
  skills.forEach(s => {
    const card = document.createElement("div");
    card.className = "student-skill-card";
    card.dataset.id = s.id;
    card.innerHTML = `
      <div style="display:flex;gap:16px;align-items:flex-start;">
        ${s.photoUrl ? `<img src="${s.photoUrl}" style="width:80px;height:80px;object-fit:cover;border-radius:8px;border:1px solid #ddd;">` : '<div style="width:80px;height:80px;background:#ecf0f1;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:24px;">💼</div>'}
        <div class="skill-info" style="flex:1;">
          <h4>${escHtml(s.name)}</h4>
          <span class="skill-level-tag ${levelClass(s.level)}">${s.level}</span>
          ${s.category ? `<span style="font-size:11px;color:var(--text-light);margin-left:8px;">${escHtml(s.category)}</span>` : ""}
          ${s.description ? `<p>${escHtml(s.description)}</p>` : ""}
          ${s.proofUrl ? `<a href="${escHtml(s.proofUrl)}" target="_blank" rel="noopener">🔗 View Proof / Portfolio</a>` : ""}
          <p class="skill-date">Added ${s.createdAt ? new Date(s.createdAt).toLocaleDateString() : ""}</p>

          <!-- Inline edit form -->
          <div class="skill-edit-form" id="edit-form-${s.id}">
            <input type="text" id="edit-name-${s.id}" value="${escHtml(s.name)}" maxlength="60" placeholder="Skill name">
            <div class="form-row">
              <select id="edit-level-${s.id}">
                ${["Beginner","Intermediate","Advanced","Expert"].map(l =>
                  `<option value="${l}" ${s.level === l ? "selected" : ""}>${l}</option>`
                ).join("")}
              </select>
              <select id="edit-category-${s.id}">
                ${["Technical","Design","Soft Skill","Language","Business","Other"].map(c =>
                  `<option value="${c}" ${s.category === c ? "selected" : ""}>${c}</option>`
                ).join("")}
              </select>
            </div>
            <textarea id="edit-desc-${s.id}" rows="2" maxlength="300" placeholder="Description">${escHtml(s.description || "")}</textarea>
            <input type="url" id="edit-proof-${s.id}" value="${escHtml(s.proofUrl || "")}" placeholder="Proof URL">
            <div style="margin-top:8px;">
              <button class="btn btn-success" onclick="saveSkillEdit('${s.id}')">Save</button>
              <button class="btn btn-secondary" onclick="cancelSkillEdit('${s.id}')">Cancel</button>
            </div>
          </div>
        </div>
      </div>
      <div class="skill-card-actions">
        <button class="btn btn-secondary" onclick="toggleSkillEdit('${s.id}')">Edit</button>
        <button class="btn btn-danger" onclick="deleteStudentSkill('${s.id}')">Remove</button>
      </div>
    `;
    container.appendChild(card);
  });
}

// Load Grades for filter
async function loadGrades() {
  try {
    const gradesSnapshot = await getDocs(collection(db, "grades"));
    const gradeFilter = document.getElementById("grade-filter");

    gradesSnapshot.forEach(gradeDoc => {
      const grade = gradeDoc.data();
      const option = document.createElement("option");
      option.value = gradeDoc.id;
      option.textContent = grade.name;
      gradeFilter.appendChild(option);
    });
  } catch (error) {
    console.error("Error loading grades:", error);
  }
}
