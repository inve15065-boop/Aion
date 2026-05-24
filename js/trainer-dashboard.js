import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { collection, getDocs, addDoc, deleteDoc, doc, getDoc, query, where } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { skillMediaHandler } from "./skill-media-handler.js";
import { loadQuestionsFromJSON } from "./load-from-json.js";
import { initAdminAptitudeUI } from "./aptitude-admin.js";
import { initSettings } from "./settings.js";
import { uploadImageToCloudinary, validateImageFile } from "./cloudinary-upload.js";

console.log("Trainer dashboard loading...");

let currentUser = null;

// Auto-load questions on first trainer login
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

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  try {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (!userDoc.exists() || userDoc.data().role !== "trainer") {
      alert("Access denied. Trainers only.");
      await signOut(auth);
      window.location.href = "../index.html";
      return;
    }

    currentUser = user;
    document.getElementById("trainer-name").textContent = userDoc.data().name;
    
    // Auto-load questions if not already loaded
    await ensureQuestionsLoaded();
    
    loadDashboardData();
    loadCourses();
    loadSkills();
    loadAssessments();
    loadStudents();
    loadGrades();
    loadCourseDropdowns();
    setupEventListeners();
    console.log("Trainer dashboard initialized successfully");
  } catch (error) {
    console.error("Auth error:", error);
  }
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "../index.html";
});

function setupEventListeners() {
  console.log("Setting up event listeners...");
  
  // Navigation
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
      const sectionId = link.getAttribute("data-section");
      document.getElementById(sectionId).classList.add("active");
      if (sectionId === "courses") loadCourses();
      else if (sectionId === "skills") loadSkills();
      else if (sectionId === "assessments") loadAssessments();
      else if (sectionId === "students") loadStudents();
      else if (sectionId === "aptitude") initAdminAptitudeUI(db, auth, currentUser);
      else if (sectionId === "settings") initSettings(currentUser, "trainer");
    });
  });

  // Create Course
  const courseForm = document.getElementById("create-course-form");
  if (courseForm) {
    // Cover image preview
    document.getElementById("course-cover-image")?.addEventListener("change", () => {
      const file = document.getElementById("course-cover-image").files[0];
      const preview = document.getElementById("course-cover-preview");
      if (!file) { preview.innerHTML = ""; return; }
      if (!file.type.startsWith("image/")) { alert("Please select an image file."); return; }
      const reader = new FileReader();
      reader.onload = e => {
        preview.innerHTML = `<img src="${e.target.result}" style="max-width:200px;max-height:120px;border-radius:6px;border:2px solid #3498db;object-fit:cover;" alt="Preview">`;
      };
      reader.readAsDataURL(file);
    });

    courseForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name        = document.getElementById("course-name").value.trim();
      const description = document.getElementById("course-description").value.trim();
      const duration    = parseInt(document.getElementById("course-duration").value);
      const gradeId     = document.getElementById("course-grade").value;
      const youtubeUrl  = document.getElementById("course-youtube").value.trim();

      if (!gradeId) { alert("Select grade"); return; }

      const btn = document.getElementById("create-course-btn");
      const msg = document.getElementById("course-create-msg");
      btn.disabled = true;
      btn.textContent = "Creating...";
      msg.textContent = "";

      // Validate YouTube URL if provided
      let youtubeVideoId = "";
      if (youtubeUrl) {
        const ytMatch = youtubeUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/);
        if (!ytMatch) {
          alert("Invalid YouTube URL. Use https://www.youtube.com/watch?v=... or https://youtu.be/...");
          btn.disabled = false;
          btn.textContent = "Create Course";
          return;
        }
        youtubeVideoId = ytMatch[1];
      }

      // Upload cover image via Cloudinary if provided
      let coverImageUrl = "";
      const coverFile = document.getElementById("course-cover-image")?.files[0];
      if (coverFile) {
        try {
          validateImageFile(coverFile);
          msg.textContent = "Uploading image...";
          coverImageUrl = await uploadImageToCloudinary(coverFile, "courses");
        } catch (imgErr) {
          alert("Image upload error: " + imgErr.message);
          btn.disabled = false;
          btn.textContent = "Create Course";
          return;
        }
      }

      try {
        await addDoc(collection(db, "courses"), {
          trainerId: currentUser.uid,
          name, description, duration, gradeId,
          coverImageUrl,
          youtubeVideoId,
          youtubeUrl,
          createdAt: new Date().toISOString()
        });
        courseForm.reset();
        document.getElementById("course-cover-preview").innerHTML = "";
        msg.textContent = "✅ Course created!";
        msg.style.color = "#27ae60";
        setTimeout(() => { msg.textContent = ""; }, 3000);
        loadDashboardData();
        loadCourses();
        loadCourseDropdowns();
      } catch (error) {
        alert("Error: " + error.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Create Course";
      }
    });
  }

  // Image file preview
  const imagesInput = document.getElementById("skill-images");
  if (imagesInput) {
    console.log("Image input found, setting up listener");
    imagesInput.addEventListener("change", (e) => {
      console.log("Images selected:", e.target.files.length);
      const preview = document.getElementById("images-preview");
      preview.innerHTML = "";
      
      Array.from(e.target.files).forEach((file, index) => {
        try {
          const info = skillMediaHandler.addImage(file);
          
          const item = document.createElement("div");
          item.className = "media-item";
          item.innerHTML = `📷 ${info.name} (${info.size}) <button type="button" class="remove-btn" data-type="image" data-index="${index}">Remove</button>`;
          preview.appendChild(item);
        } catch (error) {
          alert(`Image error: ${error.message}`);
        }
      });
      updateMediaCount();
    });
  } else {
    console.warn("Image input NOT found");
  }

  // PDF file preview
  const pdfInput = document.getElementById("skill-pdfs");
  if (pdfInput) {
    pdfInput.addEventListener("change", (e) => {
      const preview = document.getElementById("pdfs-preview");
      preview.innerHTML = "";
      
      Array.from(e.target.files).forEach((file, index) => {
        try {
          const info = skillMediaHandler.addPdf(file);
          
          const item = document.createElement("div");
          item.className = "media-item";
          item.innerHTML = `📄 ${info.name} (${info.size}) <button type="button" class="remove-btn" data-type="pdf" data-index="${index}">Remove</button>`;
          preview.appendChild(item);
        } catch (error) {
          alert(`PDF error: ${error.message}`);
        }
      });
      updateMediaCount();
    });
  }

  // YouTube URL handler
  const addYoutubeBtn = document.getElementById("add-youtube-btn");
  if (addYoutubeBtn) {
    addYoutubeBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      const youtubeUrl = document.getElementById("youtube-url").value.trim();
      
      if (!youtubeUrl) {
        alert("Please enter a YouTube URL");
        return;
      }
      
      try {
        const youtubeData = skillMediaHandler.addYouTubeLink(youtubeUrl);
        
        const preview = document.getElementById("youtube-preview");
        const item = document.createElement("div");
        item.className = "media-item";
        item.innerHTML = `📺 YouTube (${youtubeData.videoId}) <button type="button" class="remove-btn" data-type="youtube" data-videoid="${youtubeData.videoId}">Remove</button>`;
        preview.appendChild(item);
        
        document.getElementById("youtube-url").value = "";
        updateMediaCount();
      } catch (error) {
        alert(`YouTube error: ${error.message}`);
      }
    });
  }

  // Add Skill with Media Upload
  const skillForm = document.getElementById("add-skill-form");
  if (skillForm) {
    skillForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("skill-name").value;
      const level = document.getElementById("skill-level").value;
      const courseId = document.getElementById("skill-course").value;
      
      if (!courseId) { alert("Select course"); return; }
      
      const mediaCount = skillMediaHandler.getMediaCount();
      if (mediaCount.total === 0) {
        alert("Please add at least one media file (image, PDF, or YouTube link)");
        return;
      }
      
      try {
        // Show uploading message
        const submitBtn = skillForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = "Publishing... (uploading media)";
        submitBtn.disabled = true;
        
        // Upload all media files
        const uploadedMedia = await skillMediaHandler.uploadAllMedia(currentUser.uid, courseId);
        
        // Save skill to Firestore
        await addDoc(collection(db, "skills"), {
          trainerId: currentUser.uid,
          name, 
          level, 
          courseId,
          media: uploadedMedia,
          createdAt: new Date().toISOString()
        });
        
        alert("✅ Skill published successfully with all media!");
        skillForm.reset();
        skillMediaHandler.clearMedia();
        document.getElementById("images-preview").innerHTML = "";
        document.getElementById("pdfs-preview").innerHTML = "";
        document.getElementById("youtube-preview").innerHTML = "";
        const mediaCountEl = document.getElementById("media-count");
        if (mediaCountEl) mediaCountEl.textContent = "0 files";
        loadDashboardData();
        loadSkills();
        
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      } catch (error) {
        alert("Error: " + error.message);
        const submitBtn = skillForm.querySelector('button[type="submit"]');
        submitBtn.textContent = originalText;
        submitBtn.disabled = false;
      }
    });
  }

  // Create Assessment
  const assessmentForm = document.getElementById("create-assessment-form");
  if (assessmentForm) {
    assessmentForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name        = document.getElementById("assessment-name").value.trim();
      const description = document.getElementById("assessment-description").value.trim();
      const type        = document.getElementById("assessment-type").value;
      const difficulty  = document.getElementById("assessment-difficulty").value;
      const courseId    = document.getElementById("assessment-course").value;
      const totalPoints = parseInt(document.getElementById("assessment-points").value);
      if (!courseId) { alert("Select course"); return; }
      try {
        await addDoc(collection(db, "assessments"), {
          trainerId: currentUser.uid,
          name, description, type, difficulty, courseId, totalPoints,
          createdAt: new Date().toISOString()
        });
        alert("Assessment created!");
        assessmentForm.reset();
        loadDashboardData();
        loadAssessments();
      } catch (error) {
        alert("Error: " + error.message);
      }
    });
  }

  // Student filter
  const filter = document.getElementById("student-course-filter");
  if (filter) {
    filter.addEventListener("change", async (e) => {
      const courseId = e.target.value;
      try {
        let enrollments;
        if (courseId) {
          enrollments = await getDocs(query(collection(db, "enrollments"), where("courseId", "==", courseId)));
        } else {
          const courses = await getDocs(query(collection(db, "courses"), where("trainerId", "==", currentUser.uid)));
          const courseIds = courses.docs.map(d => d.id);
          enrollments = courseIds.length > 0 ? await getDocs(query(collection(db, "enrollments"), where("courseId", "in", courseIds))) : { empty: true, docs: [] };
        }
        const container = document.getElementById("students-list");
        container.innerHTML = "";
        if (enrollments.empty) {
          container.innerHTML = '<div class="empty-state"><p>No students</p></div>';
          return;
        }
        for (const e of enrollments.docs) {
          const enrollment = e.data();
          const user = await getDoc(doc(db, "users", enrollment.userId));
          const course = await getDoc(doc(db, "courses", enrollment.courseId));
          if (user.exists() && course.exists()) {
            const card = document.createElement("div");
            card.className = "item-card";
            card.innerHTML = `<h4>${user.data().name}</h4><p><strong>Course:</strong> ${course.data().name}</p><p><strong>Progress:</strong> ${enrollment.progress || 0}%</p>`;
            container.appendChild(card);
          }
        }
      } catch (error) {
        console.error("Filter error:", error);
      }
    });
  }
}

// Update media count display
function updateMediaCount() {
  const count = skillMediaHandler.getMediaCount();
  const countDisplay = document.getElementById("media-count");
  if (countDisplay) {
    countDisplay.textContent = `${count.total} file${count.total !== 1 ? 's' : ''} selected`;
  }
}

// Remove media items
document.addEventListener("click", (e) => {
  if (e.target.classList.contains("remove-btn")) {
    const type = e.target.dataset.type;
    const index = e.target.dataset.index;
    const videoId = e.target.dataset.videoid;
    
    if (type === "image" && index !== undefined) {
      skillMediaHandler.selectedMedia.images.splice(index, 1);
      document.getElementById("skill-images").value = "";
    } else if (type === "pdf" && index !== undefined) {
      skillMediaHandler.selectedMedia.pdfs.splice(index, 1);
      document.getElementById("skill-pdfs").value = "";
    } else if (type === "youtube" && videoId) {
      skillMediaHandler.selectedMedia.youtubeLinks = skillMediaHandler.selectedMedia.youtubeLinks.filter(v => v.videoId !== videoId);
    }
    
    updateMediaCount();
    e.target.closest(".media-item").remove();
  }
});

// Export quiz to PDF
window.exportQuizToPDF = async () => {
  if (!currentQuizId) return;
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  let yPos = 20;
  
  // Header
  doc.setFontSize(20);
  doc.text(`Quiz: ${currentQuizName}`, 20, yPos);
  yPos += 15;
  
  doc.setFontSize(12);
  doc.text(`Total Questions: ${quizQuestions.length}`, 20, yPos);
  yPos += 10;
  doc.text(`Total Points: ${quizQuestions.reduce((sum, q) => sum + (q.points || 0), 0)}`, 20, yPos);
  yPos += 15;
  
  // Questions
  quizQuestions.forEach((q, idx) => {
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`Q${idx + 1} (${q.points} pts) [${q.type}]`, 20, yPos);
    yPos += 8;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    const questionLines = doc.splitTextToSize(q.text, 170);
    doc.text(questionLines, 25, yPos);
    yPos += (questionLines.length * 7) + 5;
    
    if (q.type === "multiple-choice" && q.options) {
      doc.text(`A: ${q.options.A}`, 30, yPos);
      yPos += 7;
      doc.text(`B: ${q.options.B}`, 30, yPos);
      yPos += 7;
      doc.text(`C: ${q.options.C}`, 30, yPos);
      yPos += 7;
      doc.text(`D: ${q.options.D}`, 30, yPos);
      yPos += 7;
    } else if (q.type === "matching" && q.matchingPairs) {
      q.matchingPairs.forEach((p, i) => {
        doc.text(`${i + 1}. ${p.left} → ____________`, 30, yPos);
        yPos += 7;
      });
    }
    
    yPos += 10;
    
    // Add page break if needed
    if (yPos > 270) {
      doc.addPage();
      yPos = 20;
    }
  });
  
  // Add answer key
  doc.addPage();
  yPos = 20;
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("Answer Key", 20, yPos);
  yPos += 15;
  doc.setFontSize(12);
  doc.setFont("helvetica", "normal");
  
  quizQuestions.forEach((q, idx) => {
    doc.text(`Q${idx + 1}: ${q.correctAnswer || (q.matchingPairs ? q.matchingPairs.map(p => `${p.left}→${p.right}`).join(", ") : "")}`, 20, yPos);
    yPos += 8;
  });
  
  doc.save(`Quiz_${currentQuizName.replace(/\s+/g, "_")}.pdf`);
};

async function loadDashboardData() {
  try {
    const courses = await getDocs(query(collection(db, "courses"), where("trainerId", "==", currentUser.uid)));
    const skills = await getDocs(query(collection(db, "skills"), where("trainerId", "==", currentUser.uid)));
    const assessments = await getDocs(query(collection(db, "assessments"), where("trainerId", "==", currentUser.uid)));
    document.getElementById("courses-count").textContent = courses.size;
    document.getElementById("skills-count").textContent = skills.size;
    document.getElementById("assessments-count").textContent = assessments.size;
    const courseIds = courses.docs.map(d => d.id);
    let students = new Set();
    if (courseIds.length > 0) {
      const enrollments = await getDocs(query(collection(db, "enrollments"), where("courseId", "in", courseIds)));
      enrollments.forEach(d => students.add(d.data().userId));
    }
    document.getElementById("students-count").textContent = students.size;
  } catch (error) {
    console.error("Dashboard error:", error);
  }
}

async function loadCourses() {
  try {
    const courses = await getDocs(query(collection(db, "courses"), where("trainerId", "==", currentUser.uid)));
    const container = document.getElementById("courses-list");
    container.innerHTML = "";
    if (courses.empty) {
      container.innerHTML = '<div class="empty-state"><p>No courses yet</p></div>';
      return;
    }
    container.style.display = "grid";
    container.style.gridTemplateColumns = "repeat(auto-fill, minmax(260px, 1fr))";
    container.style.gap = "18px";

    courses.forEach(d => {
      const course = d.data();
      const card = document.createElement("div");
      card.className = "photo-card";

      let mediaHtml = "";
      if (course.coverImageUrl) {
        mediaHtml = `<img src="${course.coverImageUrl}" class="photo-card-img" alt="${course.name}" />`;
      } else if (course.youtubeVideoId) {
        mediaHtml = `<img src="https://img.youtube.com/vi/${course.youtubeVideoId}/mqdefault.jpg" class="photo-card-img" alt="${course.name}" />`;
      } else {
        mediaHtml = `<div class="photo-card-placeholder">📚</div>`;
      }

      const ytBadge = course.youtubeVideoId
        ? `<a href="${course.youtubeUrl}" target="_blank" rel="noopener" style="font-size:11px;color:#e74c3c;text-decoration:none;">▶ YouTube Intro</a>`
        : "";

      card.innerHTML = `
        ${mediaHtml}
        <div class="photo-card-body">
          <h4 class="photo-card-title">${course.name}</h4>
          <p class="photo-card-meta">⏱ ${course.duration}h</p>
          <p class="photo-card-meta" style="font-size:12px;opacity:0.8;">${(course.description || "").substring(0, 80)}${course.description?.length > 80 ? "…" : ""}</p>
          ${ytBadge}
          <button class="btn btn-danger" style="margin-top:10px;width:100%;" onclick="window.deleteCourse('${d.id}')">Delete</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Load courses error:", error);
  }
}

window.deleteCourse = async (id) => {
  if (confirm("Delete this course?")) {
    try {
      await deleteDoc(doc(db, "courses", id));
      alert("Deleted");
      loadDashboardData();
      loadCourses();
      loadCourseDropdowns();
    } catch (error) {
      alert("Error: " + error.message);
    }
  }
};

async function loadSkills() {
  try {
    const skills = await getDocs(query(collection(db, "skills"), where("trainerId", "==", currentUser.uid)));
    const container = document.getElementById("skills-list");
    container.innerHTML = "";
    if (skills.empty) {
      container.innerHTML = '<div class="empty-state"><p>No skills yet</p></div>';
      return;
    }
    container.style.display = "grid";
    container.style.gridTemplateColumns = "repeat(auto-fill, minmax(260px, 1fr))";
    container.style.gap = "18px";

    skills.forEach(d => {
      const skill = d.data();
      const card = document.createElement("div");
      card.className = "photo-card";

      const imgHtml = skill.coverImageUrl
        ? `<img src="${skill.coverImageUrl}" class="photo-card-img" alt="${skill.name}" />`
        : `<div class="photo-card-placeholder">🎓</div>`;

      let mediaLinks = "";
      if (skill.media) {
        if (skill.media.images?.length)   mediaLinks += `<span class="media-pill">📷 ${skill.media.images.length}</span>`;
        if (skill.media.pdfs?.length)     mediaLinks += `<span class="media-pill">📄 ${skill.media.pdfs.length}</span>`;
        if (skill.media.videos?.length)   mediaLinks += `<span class="media-pill">🎥 ${skill.media.videos.length}</span>`;
        if (skill.media.youtubeLinks?.length) mediaLinks += `<span class="media-pill">📺 ${skill.media.youtubeLinks.length}</span>`;
      }

      card.innerHTML = `
        ${imgHtml}
        <div class="photo-card-body">
          <span class="photo-card-tag">${skill.level || ""}</span>
          <h4 class="photo-card-title">${skill.name}</h4>
          ${mediaLinks ? `<div class="photo-card-media">${mediaLinks}</div>` : ""}
          <button class="btn btn-danger" style="margin-top:10px;width:100%;" onclick="window.deleteSkill('${d.id}')">Delete</button>
        </div>
      `;
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Load skills error:", error);
  }
}

window.deleteSkill = async (id) => {
  if (confirm("Delete this skill?")) {
    try {
      await deleteDoc(doc(db, "skills", id));
      alert("Deleted");
      loadDashboardData();
      loadSkills();
    } catch (error) {
      alert("Error: " + error.message);
    }
  }
};

async function loadAssessments() {
  try {
    const assessments = await getDocs(query(collection(db, "assessments"), where("trainerId", "==", currentUser.uid)));
    const container = document.getElementById("assessments-list");
    container.innerHTML = "";
    if (assessments.empty) {
      container.innerHTML = '<div class="empty-state"><p>No assessments yet</p></div>';
      return;
    }
    assessments.forEach(d => {
      const assessment = d.data();
      const card = document.createElement("div");
      card.className = "item-card";
      let content = `<h4>${assessment.name}</h4><p><strong>Type:</strong> ${assessment.type}</p><p><strong>Points:</strong> ${assessment.totalPoints}</p>`;
      
      // Add "Add Questions" button for quizzes
      if (assessment.type === "Quiz") {
        content += `<button class="btn" onclick="window.editQuiz('${d.id}', '${assessment.name}')">Add Questions</button>`;
      }
      
      content += `<button class="btn" onclick="window.deleteAssessment('${d.id}')" style="background-color: #e74c3c; margin-left: 5px;">Delete</button>`;
      card.innerHTML = content;
      container.appendChild(card);
    });
  } catch (error) {
    console.error("Load assessments error:", error);
  }
}

window.deleteAssessment = async (id) => {
  if (confirm("Delete this assessment?")) {
    try {
      await deleteDoc(doc(db, "assessments", id));
      alert("Deleted");
      loadDashboardData();
      loadAssessments();
    } catch (error) {
      alert("Error: " + error.message);
    }
  }
};

async function loadStudents() {
  try {
    const courses = await getDocs(query(collection(db, "courses"), where("trainerId", "==", currentUser.uid)));
    const courseIds = courses.docs.map(d => d.id);
    const container = document.getElementById("students-list");
    container.innerHTML = "";
    if (courseIds.length === 0) {
      container.innerHTML = '<div class="empty-state"><p>Create courses first</p></div>';
      return;
    }
    const enrollments = await getDocs(query(collection(db, "enrollments"), where("courseId", "in", courseIds)));
    if (enrollments.empty) {
      container.innerHTML = '<div class="empty-state"><p>No students yet</p></div>';
      return;
    }
    for (const e of enrollments.docs) {
      const enrollment = e.data();
      const user = await getDoc(doc(db, "users", enrollment.userId));
      const course = await getDoc(doc(db, "courses", enrollment.courseId));
      if (user.exists() && course.exists()) {
        const card = document.createElement("div");
        card.className = "item-card";
        card.innerHTML = `<h4>${user.data().name}</h4><p><strong>Course:</strong> ${course.data().name}</p><p><strong>Progress:</strong> ${enrollment.progress || 0}%</p>`;
        container.appendChild(card);
      }
    }
  } catch (error) {
    console.error("Load students error:", error);
  }
}

async function loadGrades() {
  try {
    const grades = await getDocs(collection(db, "grades"));
    const select = document.getElementById("course-grade");
    grades.forEach(d => {
      const option = document.createElement("option");
      option.value = d.id;
      option.textContent = d.data().name;
      select.appendChild(option);
    });
  } catch (error) {
    console.error("Load grades error:", error);
  }
}

async function loadCourseDropdowns() {
  try {
    const courses = await getDocs(query(collection(db, "courses"), where("trainerId", "==", currentUser.uid)));
    const selects = ["skill-course", "assessment-course", "student-course-filter"];
    selects.forEach(id => {
      const select = document.getElementById(id);
      while (select.options.length > 1) select.remove(1);
      courses.forEach(d => {
        const option = document.createElement("option");
        option.value = d.id;
        option.textContent = d.data().name;
        select.appendChild(option);
      });
    });
  } catch (error) {
    console.error("Load dropdowns error:", error);
  }
}


// Quiz Question Management
let currentQuizId = null;
let currentQuizName = null;
let quizQuestions = [];

window.editQuiz = async (quizId, quizName) => {
  currentQuizId = quizId;
  currentQuizName = quizName;
  
  // Hide assessments, show quiz questions
  document.getElementById("assessments").classList.remove("active");
  document.getElementById("quiz-questions").classList.add("active");
  document.getElementById("quiz-title").textContent = `Editing: ${quizName}`;
  
  // Load existing questions
  await loadQuizQuestions();
  setupQuestionTypeToggle();
};

window.backToAssessments = () => {
  document.getElementById("quiz-questions").classList.remove("active");
  document.getElementById("assessments").classList.add("active");
  currentQuizId = null;
  currentQuizName = null;
  quizQuestions = [];
};

async function loadQuizQuestions() {
  try {
    const questionsRef = collection(db, "assessments", currentQuizId, "questions");
    const snapshot = await getDocs(questionsRef);
    quizQuestions = [];
    
    const container = document.getElementById("questions-list");
    container.innerHTML = "";
    
    if (snapshot.empty) {
      container.innerHTML = '<div class="empty-state"><p>No questions added yet.</p></div>';
      updateQuizStats();
      return;
    }
    
    snapshot.forEach((doc, index) => {
      const question = doc.data();
      quizQuestions.push({ id: doc.id, ...question });
      
      const card = document.createElement("div");
      card.className = "item-card";
      let content = `<h4>Q${index + 1} <span style="font-size:11px;background:#3498db;color:white;padding:2px 8px;border-radius:10px;margin-left:6px;">${question.type}</span>`;
      if (question.difficulty) content += ` <span style="font-size:11px;background:#95a5a6;color:white;padding:2px 8px;border-radius:10px;">${question.difficulty}</span>`;
      content += `</h4>`;
      content += `<p style="margin:6px 0;"><strong>Q:</strong> ${question.text}</p>`;

      if (question.type === "multiple-choice" && question.options) {
        content += `<p style="font-size:12px;color:#555;">A: ${question.options.A} | B: ${question.options.B} | C: ${question.options.C} | D: ${question.options.D}</p>`;
        content += `<p style="font-size:12px;color:#27ae60;"><strong>Answer:</strong> ${question.correctAnswer}</p>`;
      } else if (question.type === "matching" && question.matchingPairs) {
        content += `<p style="font-size:12px;color:#555;">${question.matchingPairs.map(p => `${p.left} → ${p.right}`).join(" | ")}</p>`;
      } else if (question.correctAnswer) {
        content += `<p style="font-size:12px;color:#27ae60;"><strong>Answer:</strong> ${question.correctAnswer}</p>`;
      }

      content += `<p style="font-size:12px;color:#7f8c8d;"><strong>Points:</strong> ${question.points}</p>`;
      content += `<button class="btn" onclick="window.deleteQuestion('${doc.id}')" style="background-color: #e74c3c; margin-top:6px;">Delete</button>`;
      
      card.innerHTML = content;
      container.appendChild(card);
    });
    
    updateQuizStats();
  } catch (error) {
    console.error("Load questions error:", error);
  }
}

function setupQuestionTypeToggle() {
  const typeSelect = document.getElementById("question-type");
  const allSections = ["multiple-choice-section","true-false-section","short-answer-section","fill-blank-section","matching-section"];

  typeSelect.addEventListener("change", (e) => {
    allSections.forEach(id => document.getElementById(id).style.display = "none");
    const map = {
      "multiple-choice": "multiple-choice-section",
      "true-false":      "true-false-section",
      "short-answer":    "short-answer-section",
      "fill-blank":      "fill-blank-section",
      "matching":        "matching-section"
    };
    if (map[e.target.value]) {
      document.getElementById(map[e.target.value]).style.display = "block";
    }
    if (e.target.value === "matching") initMatchingPairs();
  });

  // Matching pair add button
  document.getElementById("add-matching-pair-btn")?.addEventListener("click", addMatchingPair);
}

let matchingPairs = [];

function initMatchingPairs() {
  matchingPairs = [];
  document.getElementById("matching-pairs-list").innerHTML = "";
  addMatchingPair(); // start with one pair
}

function addMatchingPair() {
  const idx = matchingPairs.length;
  matchingPairs.push({ left: "", right: "" });
  const list = document.getElementById("matching-pairs-list");
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;margin-bottom:8px;align-items:center;";
  row.dataset.idx = idx;
  row.innerHTML = `
    <input type="text" placeholder="Left item" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:4px;" data-side="left" data-idx="${idx}">
    <span style="color:#7f8c8d;">→</span>
    <input type="text" placeholder="Right item (answer)" style="flex:1;padding:8px;border:1px solid #ddd;border-radius:4px;" data-side="right" data-idx="${idx}">
    <button type="button" style="background:#e74c3c;color:white;border:none;padding:6px 10px;border-radius:4px;cursor:pointer;" onclick="this.parentElement.remove(); matchingPairs.splice(${idx},1);">✕</button>
  `;
  row.querySelectorAll("input").forEach(inp => {
    inp.addEventListener("input", () => {
      const i = parseInt(inp.dataset.idx);
      if (matchingPairs[i]) matchingPairs[i][inp.dataset.side] = inp.value.trim();
    });
  });
  list.appendChild(row);
}

// Add question form handler
const questionForm = document.getElementById("add-question-form");
if (questionForm) {
  questionForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    if (!currentQuizId) {
      alert("No quiz selected");
      return;
    }
    
    const questionText = document.getElementById("question-text").value;
    const questionType = document.getElementById("question-type").value;
    const points = parseInt(document.getElementById("question-points").value);
    
    if (!questionType) {
      alert("Please select a question type");
      return;
    }
    
    let questionData = {
      text: questionText,
      type: questionType,
      points: points,
      difficulty: document.getElementById("question-difficulty").value,
      createdAt: new Date().toISOString()
    };
    
    // Add type-specific data
    if (questionType === "multiple-choice") {
      const optionA = document.getElementById("option-a").value;
      const optionB = document.getElementById("option-b").value;
      const optionC = document.getElementById("option-c").value;
      const optionD = document.getElementById("option-d").value;
      const correctAnswer = document.getElementById("correct-answer").value;
      
      if (!optionA || !optionB || !optionC || !optionD || !correctAnswer) {
        alert("Please fill all options and select correct answer");
        return;
      }
      
      questionData.options = { A: optionA, B: optionB, C: optionC, D: optionD };
      questionData.correctAnswer = correctAnswer;
    } else if (questionType === "true-false") {
      const answer = document.getElementById("true-false-answer").value;
      if (!answer) { alert("Please select the correct answer"); return; }
      questionData.correctAnswer = answer;
    } else if (questionType === "short-answer") {
      const answer = document.getElementById("short-answer-text").value.trim();
      if (!answer) { alert("Please enter the correct answer"); return; }
      questionData.correctAnswer = answer;
    } else if (questionType === "fill-blank") {
      const answer = document.getElementById("fill-blank-answer").value.trim();
      if (!answer) { alert("Please enter the correct answer for the blank"); return; }
      if (!questionText.includes("___")) {
        alert('Question text must contain ___ to mark the blank. e.g. "The capital of France is ___."');
        return;
      }
      questionData.correctAnswer = answer;
    } else if (questionType === "matching") {
      // Collect current values from inputs
      const rows = document.querySelectorAll("#matching-pairs-list [data-side='left']");
      const pairs = [];
      rows.forEach(inp => {
        const idx = parseInt(inp.dataset.idx);
        const rightInp = document.querySelector(`#matching-pairs-list [data-side='right'][data-idx='${idx}']`);
        const left = inp.value.trim();
        const right = rightInp?.value.trim();
        if (left && right) pairs.push({ left, right });
      });
      if (pairs.length < 2) { alert("Add at least 2 matching pairs"); return; }
      questionData.matchingPairs = pairs;
    }
    
    try {
      // Add question to Firestore
      const questionsRef = collection(db, "assessments", currentQuizId, "questions");
      await addDoc(questionsRef, questionData);
      
      alert("Question added successfully!");
      questionForm.reset();
      document.getElementById("multiple-choice-section").style.display = "none";
      document.getElementById("true-false-section").style.display = "none";
      document.getElementById("short-answer-section").style.display = "none";
      document.getElementById("fill-blank-section").style.display = "none";
      document.getElementById("matching-section").style.display = "none";
      matchingPairs = [];
      document.getElementById("matching-pairs-list").innerHTML = "";
      
      await loadQuizQuestions();
    } catch (error) {
      alert("Error adding question: " + error.message);
    }
  });
}

window.deleteQuestion = async (questionId) => {
  if (confirm("Delete this question?")) {
    try {
      await deleteDoc(doc(db, "assessments", currentQuizId, "questions", questionId));
      alert("Question deleted");
      await loadQuizQuestions();
    } catch (error) {
      alert("Error: " + error.message);
    }
  }
};

function updateQuizStats() {
  document.getElementById("total-questions").textContent = quizQuestions.length;
  const totalPoints = quizQuestions.reduce((sum, q) => sum + (q.points || 0), 0);
  document.getElementById("total-quiz-points").textContent = totalPoints;
}

// Back button handler
const backBtn = document.getElementById("back-to-assessments-btn");
if (backBtn) {
  backBtn.addEventListener("click", window.backToAssessments);
}

// Publish quiz button
const publishBtn = document.getElementById("publish-quiz-btn");
if (publishBtn) {
  publishBtn.addEventListener("click", async () => {
    if (quizQuestions.length === 0) {
      alert("Please add at least one question before publishing");
      return;
    }
    alert("Quiz published successfully with " + quizQuestions.length + " questions!");
    window.backToAssessments();
    loadAssessments();
  });
}
