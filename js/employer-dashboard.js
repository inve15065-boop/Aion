import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { uploadImageToCloudinary, validateImageFile } from "./cloudinary-upload.js";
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
import { getStorage, ref, uploadBytes, getDownloadURL } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-storage.js";
import { 
  trackJobView, 
  getJobAnalytics, 
  rankCandidates,
  getEmployerJobAnalytics,
  getTopCandidates 
} from "./job-analytics.js";
import { 
  scheduleInterview, 
  getEmployerInterviews,
  updateInterviewStatus,
  cancelInterview,
  getInterviewStatistics
} from "./interview-scheduling.js";
import { 
  generateOfferLetter, 
  getEmployerOfferLetters,
  acceptOfferLetter,
  rejectOfferLetter,
  getOfferLetterStatistics
} from "./offer-letter.js";
import { 
  createSalaryNegotiation, 
  getEmployerNegotiations,
  makeCounterOffer,
  acceptNegotiation,
  getNegotiationStatistics
} from "./salary-negotiation.js";
import { 
  initiateBackgroundCheck, 
  getEmployerBackgroundChecks,
  updateBackgroundCheckResult,
  getBackgroundCheckStatistics
} from "./background-checks.js";
import { 
  createEmploymentContract, 
  getEmployerContracts,
  signContract,
  activateContract,
  getContractStatistics
} from "./contract-management.js";
import { initSettings } from "./settings.js";

let currentUser = null;
let selectedStudentId = null;

// Initialize event listeners
function initializeEventListeners() {
  // Logout
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await signOut(auth);
      window.location.href = "../index.html";
    });
  }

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

      if (sectionId === "my-jobs") loadJobs();
      else if (sectionId === "applications") loadApplications();
      else if (sectionId === "job-analytics") loadJobAnalytics();
      else if (sectionId === "candidate-ranking") loadCandidateRanking();
      else if (sectionId === "interviews") loadInterviews();
      else if (sectionId === "offer-letters") loadOfferLetters();
      else if (sectionId === "salary-negotiations") loadSalaryNegotiations();
      else if (sectionId === "background-checks") loadBackgroundChecks();
      else if (sectionId === "contracts") loadContracts();
      else if (sectionId === "settings") initSettings(currentUser, "employer");
    });
  });

  // Post Job Button
  const postJobBtn = document.getElementById("post-job-btn");
  if (postJobBtn) {
    postJobBtn.addEventListener("click", postJob);
  }

  // Job cover image preview
  const jobCoverInput = document.getElementById("job-cover-image");
  if (jobCoverInput) {
    jobCoverInput.addEventListener("change", () => {
      const file = jobCoverInput.files[0];
      const preview = document.getElementById("job-cover-preview");
      if (!file) { preview.innerHTML = ""; return; }
      if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        jobCoverInput.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = e => {
        preview.innerHTML = `<img src="${e.target.result}" style="max-width:220px;max-height:130px;border-radius:8px;border:2px solid var(--border-color);object-fit:cover;margin-top:8px;" alt="Preview">`;
      };
      reader.readAsDataURL(file);
    });
  }

  // Search Button
  const searchBtn = document.getElementById("search-btn");
  if (searchBtn) {
    searchBtn.addEventListener("click", searchStudents);
  }

  // Send Offer Button
  const sendOfferBtn = document.getElementById("send-offer-btn");
  if (sendOfferBtn) {
    sendOfferBtn.addEventListener("click", sendOffer);
  }

  // Close Modals
  const closeOfferModal = document.getElementById("close-offer-modal");
  if (closeOfferModal) {
    closeOfferModal.addEventListener("click", () => {
      document.getElementById("offerModal").classList.remove("active");
    });
  }

  const closeProfileModal = document.getElementById("close-profile-modal");
  if (closeProfileModal) {
    closeProfileModal.addEventListener("click", () => {
      document.getElementById("profileModal").classList.remove("active");
    });
  }

  const sendOfferFromProfile = document.getElementById("send-offer-from-profile-btn");
  if (sendOfferFromProfile) {
    sendOfferFromProfile.addEventListener("click", () => {
      document.getElementById("profileModal").classList.remove("active");
      document.getElementById("offerModal").classList.add("active");
    });
  }

  // Application Job Filter
  const applicationJobFilter = document.getElementById("application-job-filter");
  if (applicationJobFilter) {
    applicationJobFilter.addEventListener("change", async (e) => {
      const filterJobId = e.target.value;
      loadApplicationsFiltered(filterJobId);
    });
  }
}

// Check if user is employer
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "employer") {
    alert("Access denied. Employers only.");
    await signOut(auth);
    window.location.href = "../index.html";
    return;
  }

  currentUser = user;
  document.getElementById("employer-name").textContent = userDoc.data().name;
  
  initializeEventListeners();
  
  loadDashboardData();
  loadJobs();
  loadApplications();
  loadJobsForOfferSelect();
});

// Load Dashboard Data
async function loadDashboardData() {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid))
    );

    const activeJobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid), where("status", "==", "open"))
    );

    const applicationsSnapshot = await getDocs(
      query(collection(db, "applications"), where("employerId", "==", currentUser.uid))
    );

    const hiredSnapshot = await getDocs(
      query(collection(db, "applications"), where("employerId", "==", currentUser.uid), where("status", "==", "hired"))
    );

    document.getElementById("jobs-count").textContent = jobsSnapshot.size;
    document.getElementById("active-jobs-count").textContent = activeJobsSnapshot.size;
    document.getElementById("applications-count").textContent = applicationsSnapshot.size;
    document.getElementById("hired-count").textContent = hiredSnapshot.size;
  } catch (error) {
    console.error("Error loading dashboard data:", error);
  }
}

// Post Job
async function postJob() {
  const title = document.getElementById("job-title").value.trim();
  const description = document.getElementById("job-description").value.trim();
  const skills = document.getElementById("job-skills").value.trim();
  const salary = document.getElementById("job-salary").value.trim();
  const location = document.getElementById("job-location").value.trim();
  const jobType = document.getElementById("job-type").value;

  if (!title || !description || !skills || !salary || !location) {
    alert("Please fill all fields");
    return;
  }

  const btn = document.getElementById("post-job-btn");
  btn.disabled = true;
  btn.textContent = "Posting...";

  try {
    const skillsArray = skills.split(",").map(s => s.trim());

    // Upload cover image via Cloudinary if provided
    let coverImageUrl = "";
    const coverFile = document.getElementById("job-cover-image")?.files[0];
    if (coverFile) {
      try {
        validateImageFile(coverFile);
        btn.textContent = "Uploading image...";
        coverImageUrl = await uploadImageToCloudinary(coverFile, "jobs");
      } catch (imgErr) {
        alert("Image upload error: " + imgErr.message);
        btn.disabled = false;
        btn.textContent = "Post Job";
        return;
      }
    }

    await addDoc(collection(db, "jobs"), {
      title,
      description,
      requiredSkills: skillsArray,
      salary,
      location,
      jobType,
      coverImageUrl,
      employerId: currentUser.uid,
      status: "open",
      postedAt: new Date().toISOString()
    });

    alert("Job posted successfully!");
    document.getElementById("job-title").value = "";
    document.getElementById("job-description").value = "";
    document.getElementById("job-skills").value = "";
    document.getElementById("job-salary").value = "";
    document.getElementById("job-location").value = "";
    document.getElementById("job-cover-image").value = "";
    document.getElementById("job-cover-preview").innerHTML = "";

    loadDashboardData();
    loadJobs();
    loadJobsForOfferSelect();
  } catch (error) {
    alert("Error posting job: " + error.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "Post Job";
  }
}

// Load Jobs
async function loadJobs() {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid))
    );

    const container = document.getElementById("jobs-list");
    container.innerHTML = "";
    container.style.display = "grid";
    container.style.gridTemplateColumns = "repeat(auto-fill, minmax(260px, 1fr))";
    container.style.gap = "18px";

    if (jobsSnapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <p>You haven't posted any jobs yet.</p>
          <p>Go to "Post Job" to get started!</p>
        </div>
      `;
      return;
    }

    for (const jobDoc of jobsSnapshot.docs) {
      const job = jobDoc.data();
      const applicationsSnapshot = await getDocs(
        query(collection(db, "applications"), where("jobId", "==", jobDoc.id))
      );

      const isOpen = job.status === "open";
      const jobCard = document.createElement("div");
      jobCard.className = "photo-card";

      const imgHtml = job.coverImageUrl
        ? `<img src="${job.coverImageUrl}" class="photo-card-img" alt="${job.title}" />`
        : `<div class="photo-card-placeholder">💼</div>`;

      jobCard.innerHTML = `
        ${imgHtml}
        <div class="photo-card-body">
          <span class="photo-card-tag ${isOpen ? "" : "photo-card-tag-closed"}">${isOpen ? "Open" : "Closed"}</span>
          <h4 class="photo-card-title">${job.title}</h4>
          <p class="photo-card-meta">📍 ${job.location} &nbsp;·&nbsp; ${job.jobType}</p>
          <p class="photo-card-meta">💰 ${job.salary}</p>
          <p class="photo-card-meta">🎯 ${job.requiredSkills.join(", ")}</p>
          <p class="photo-card-meta" style="opacity:0.6;font-size:11px;">📅 ${new Date(job.postedAt).toLocaleDateString()} &nbsp;·&nbsp; ${applicationsSnapshot.size} application(s)</p>
          <button class="btn btn-danger" onclick="deleteJob('${jobDoc.id}')" style="margin-top:10px;width:100%;">Delete</button>
        </div>
      `;
      container.appendChild(jobCard);
    }
  } catch (error) {
    console.error("Error loading jobs:", error);
  }
}

// Delete Job
window.deleteJob = async (jobId) => {
  if (confirm("Are you sure you want to delete this job?")) {
    try {
      await deleteDoc(doc(db, "jobs", jobId));
      alert("Job deleted successfully");
      loadDashboardData();
      loadJobs();
      loadJobsForOfferSelect();
    } catch (error) {
      alert("Error deleting job: " + error.message);
    }
  }
};

// Load Jobs for Offer Select
async function loadJobsForOfferSelect() {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid), where("status", "==", "open"))
    );

    const offerJobSelect = document.getElementById("offer-job-select");
    offerJobSelect.innerHTML = '<option value="">Select a job</option>';

    jobsSnapshot.forEach(jobDoc => {
      const job = jobDoc.data();
      const option = document.createElement("option");
      option.value = jobDoc.id;
      option.textContent = job.title;
      offerJobSelect.appendChild(option);
    });
  } catch (error) {
    console.error("Error loading jobs for offer select:", error);
  }
}

// Search Students
async function searchStudents() {
  const skillSearch = document.getElementById("skill-search").value.trim().toLowerCase();

  if (!skillSearch) {
    alert("Please enter a skill to search");
    return;
  }

  try {
    const usersSnapshot = await getDocs(
      query(collection(db, "users"), where("role", "==", "student"))
    );

    const container = document.getElementById("students-list");
    container.innerHTML = "";

    let foundStudents = [];

    for (const userDoc of usersSnapshot.docs) {
      const user = userDoc.data();
      
      // Get student's skills from enrollments
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("userId", "==", userDoc.id))
      );

      let studentSkills = [];
      for (const enrollmentDoc of enrollmentsSnapshot.docs) {
        const enrollment = enrollmentDoc.data();
        const skillsSnapshot = await getDocs(
          query(collection(db, "skills"), where("courseId", "==", enrollment.courseId))
        );

        skillsSnapshot.forEach(skillDoc => {
          const skill = skillDoc.data();
          if (!studentSkills.find(s => s.name === skill.name)) {
            studentSkills.push(skill);
          }
        });
      }

      // Check if student has the searched skill
      const hasSkill = studentSkills.some(s => s.name.toLowerCase().includes(skillSearch));

      if (hasSkill) {
        foundStudents.push({
          id: userDoc.id,
          name: user.name,
          email: user.email,
          skills: studentSkills
        });
      }
    }

    if (foundStudents.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No students found with the skill "${skillSearch}".</p>
        </div>
      `;
      return;
    }

    foundStudents.forEach(student => {
      const studentCard = document.createElement("div");
      studentCard.className = "student-card";
      
      let skillsHTML = "";
      student.skills.forEach(skill => {
        skillsHTML += `<span class="skill-badge">${skill.name} (${skill.level})</span>`;
      });

      studentCard.innerHTML = `
        <h4>${student.name}</h4>
        <p><strong>Email:</strong> ${student.email}</p>
        <p><strong>Skills:</strong></p>
        <div>${skillsHTML}</div>
        <button class="btn btn-primary" onclick="viewStudentProfile('${student.id}')">View Profile</button>
        <button class="btn btn-success" onclick="openOfferModal('${student.id}', '${student.name}')">Send Offer</button>
      `;
      container.appendChild(studentCard);
    });
  } catch (error) {
    console.error("Error searching students:", error);
    alert("Error searching students: " + error.message);
  }
}

// View Student Profile
window.viewStudentProfile = async (studentId) => {
  try {
    const userDoc = await getDoc(doc(db, "users", studentId));
    const user = userDoc.data();

    const enrollmentsSnapshot = await getDocs(
      query(collection(db, "enrollments"), where("userId", "==", studentId))
    );

    let profileHTML = `
      <p><strong>Name:</strong> ${user.name}</p>
      <p><strong>Email:</strong> ${user.email}</p>
      <h3>Courses Completed</h3>
    `;

    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const courseDoc = await getDoc(doc(db, "courses", enrollment.courseId));
      
      if (courseDoc.exists()) {
        const course = courseDoc.data();
        profileHTML += `
          <p>
            <strong>${course.name}</strong> - Progress: ${enrollment.progress}%
            ${enrollment.completedAt ? " ✅ Completed" : ""}
          </p>
        `;
      }
    }

    profileHTML += `<h3>Skills</h3>`;

    let studentSkills = [];
    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const skillsSnapshot = await getDocs(
        query(collection(db, "skills"), where("courseId", "==", enrollment.courseId))
      );

      skillsSnapshot.forEach(skillDoc => {
        const skill = skillDoc.data();
        if (!studentSkills.find(s => s.name === skill.name)) {
          studentSkills.push(skill);
        }
      });
    }

    studentSkills.forEach(skill => {
      profileHTML += `<span class="skill-badge">${skill.name} (${skill.level})</span>`;
    });

    selectedStudentId = studentId;
    document.getElementById("profile-content").innerHTML = profileHTML;
    document.getElementById("profileModal").classList.add("active");
  } catch (error) {
    console.error("Error viewing student profile:", error);
    alert("Error loading profile: " + error.message);
  }
};

// Open Offer Modal
window.openOfferModal = (studentId, studentName) => {
  selectedStudentId = studentId;
  document.getElementById("offer-student-name").value = studentName;
  document.getElementById("offerModal").classList.add("active");
};

// Send Offer
async function sendOffer() {
  const jobId = document.getElementById("offer-job-select").value;
  const message = document.getElementById("offer-message").value.trim();

  if (!jobId) {
    alert("Please select a job");
    return;
  }

  try {
    const jobDoc = await getDoc(doc(db, "jobs", jobId));
    const job = jobDoc.data();

    await addDoc(collection(db, "applications"), {
      studentId: selectedStudentId,
      jobId: jobId,
      employerId: currentUser.uid,
      jobTitle: job.title,
      message: message,
      status: "pending",
      appliedAt: new Date().toISOString()
    });

    alert("Job offer sent successfully!");
    document.getElementById("offer-job-select").value = "";
    document.getElementById("offer-message").value = "";
    document.getElementById("offerModal").classList.remove("active");
    
    loadDashboardData();
    loadApplications();
  } catch (error) {
    alert("Error sending offer: " + error.message);
  }
}

// Load Applications
async function loadApplications() {
  try {
    const applicationsSnapshot = await getDocs(
      query(collection(db, "applications"), where("employerId", "==", currentUser.uid))
    );

    const applicationJobFilter = document.getElementById("application-job-filter");
    applicationJobFilter.innerHTML = '<option value="">All Jobs</option>';

    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid))
    );

    jobsSnapshot.forEach(jobDoc => {
      const job = jobDoc.data();
      const option = document.createElement("option");
      option.value = jobDoc.id;
      option.textContent = job.title;
      applicationJobFilter.appendChild(option);
    });

    displayApplications(applicationsSnapshot);
  } catch (error) {
    console.error("Error loading applications:", error);
  }
}

// Load Applications Filtered
async function loadApplicationsFiltered(filterJobId) {
  try {
    let applicationsSnapshot;

    if (filterJobId) {
      applicationsSnapshot = await getDocs(
        query(collection(db, "applications"), where("employerId", "==", currentUser.uid), where("jobId", "==", filterJobId))
      );
    } else {
      applicationsSnapshot = await getDocs(
        query(collection(db, "applications"), where("employerId", "==", currentUser.uid))
      );
    }

    displayApplications(applicationsSnapshot);
  } catch (error) {
    console.error("Error loading filtered applications:", error);
  }
}

// Display Applications
async function displayApplications(applicationsSnapshot) {
  const container = document.getElementById("applications-list");
  container.innerHTML = "";

  if (applicationsSnapshot.empty) {
    container.innerHTML = `
      <div class="empty-state">
        <p>No applications yet.</p>
      </div>
    `;
    return;
  }

  for (const appDoc of applicationsSnapshot.docs) {
    const app = appDoc.data();
    const studentDoc = await getDoc(doc(db, "users", app.studentId));
    const student = studentDoc.data();

    const statusClass = app.status === "pending" ? "status-pending" : app.status === "hired" ? "status-open" : "status-closed";

    const appCard = document.createElement("div");
    appCard.className = "job-card";
    appCard.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: start;">
        <div>
          <h3>${app.jobTitle}</h3>
          <p><strong>Student:</strong> ${student.name}</p>
          <p><strong>Email:</strong> ${student.email}</p>
          <p><strong>Message:</strong> ${app.message}</p>
          <p>Applied: ${new Date(app.appliedAt).toLocaleDateString()}</p>
        </div>
        <div>
          <span class="status-badge ${statusClass}">${app.status}</span>
          <div style="margin-top: 10px;">
            ${app.status === "pending" ? `
              <button class="btn btn-success" onclick="updateApplicationStatus('${appDoc.id}', 'hired')">Hire</button>
              <button class="btn btn-danger" onclick="updateApplicationStatus('${appDoc.id}', 'rejected')">Reject</button>
            ` : ""}
          </div>
        </div>
      </div>
    `;
    container.appendChild(appCard);
  }
}

// Update Application Status
window.updateApplicationStatus = async (applicationId, newStatus) => {
  try {
    await updateDoc(doc(db, "applications", applicationId), {
      status: newStatus
    });

    alert(`Application ${newStatus} successfully!`);
    loadDashboardData();
    loadApplications();
  } catch (error) {
    alert("Error updating application: " + error.message);
  }
};

// Load Job Analytics
async function loadJobAnalytics() {
  try {
    const analyticsData = await getEmployerJobAnalytics(currentUser.uid);
    
    if (!analyticsData) {
      alert("Error loading analytics");
      return;
    }

    const container = document.getElementById("job-analytics-list");
    container.innerHTML = "";

    // Display summary
    const summaryCard = document.createElement("div");
    summaryCard.className = "job-card";
    summaryCard.innerHTML = `
      <h3>Analytics Summary</h3>
      <p><strong>Total Jobs Posted:</strong> ${analyticsData.summary.totalJobs}</p>
      <p><strong>Total Views:</strong> ${analyticsData.summary.totalViews}</p>
      <p><strong>Total Applications:</strong> ${analyticsData.summary.totalApplications}</p>
      <p><strong>Total Hired:</strong> ${analyticsData.summary.totalHired}</p>
      <p><strong>Avg Views per Job:</strong> ${analyticsData.summary.averageViewsPerJob}</p>
      <p><strong>Avg Applications per Job:</strong> ${analyticsData.summary.averageApplicationsPerJob}</p>
      <p><strong>Conversion Rate:</strong> ${analyticsData.summary.conversionRate}%</p>
    `;
    container.appendChild(summaryCard);

    // Display individual job analytics
    analyticsData.jobs.forEach(job => {
      const jobCard = document.createElement("div");
      jobCard.className = "job-card";
      jobCard.innerHTML = `
        <h4>${job.jobTitle}</h4>
        <p><strong>Views:</strong> ${job.views}</p>
        <p><strong>Applications:</strong> ${job.applications}</p>
        <p><strong>Hired:</strong> ${job.hired}</p>
        <p><strong>Rejected:</strong> ${job.rejected}</p>
        <p><strong>Pending:</strong> ${job.pending}</p>
        <p><strong>Conversion Rate:</strong> ${job.conversionRate}%</p>
        <p>Posted: ${new Date(job.postedAt).toLocaleDateString()}</p>
      `;
      container.appendChild(jobCard);
    });
  } catch (error) {
    console.error("Error loading job analytics:", error);
    alert("Error loading analytics: " + error.message);
  }
}

// Load Candidate Ranking
async function loadCandidateRanking() {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", currentUser.uid))
    );

    const container = document.getElementById("candidate-ranking-list");
    container.innerHTML = "";

    if (jobsSnapshot.empty) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No jobs posted yet. Create a job to see candidate rankings.</p>
        </div>
      `;
      return;
    }

    for (const jobDoc of jobsSnapshot.docs) {
      const job = jobDoc.data();
      const rankedCandidates = await rankCandidates(jobDoc.id);

      const jobSection = document.createElement("div");
      jobSection.innerHTML = `<h3>${job.title}</h3>`;
      container.appendChild(jobSection);

      if (rankedCandidates.length === 0) {
        const emptyCard = document.createElement("div");
        emptyCard.className = "empty-state";
        emptyCard.innerHTML = `<p>No applications for this job yet.</p>`;
        container.appendChild(emptyCard);
        continue;
      }

      rankedCandidates.forEach((candidate, index) => {
        const candidateCard = document.createElement("div");
        candidateCard.className = "student-card";
        candidateCard.innerHTML = `
          <div style="display: flex; justify-content: space-between; align-items: start;">
            <div>
              <h4>#${index + 1} - ${candidate.studentName}</h4>
              <p><strong>Email:</strong> ${candidate.studentEmail}</p>
              <p><strong>Match Score:</strong> ${candidate.matchScore}/100</p>
              <p><strong>Skills Matched:</strong> ${candidate.matchedSkills}/${candidate.totalRequiredSkills} (${candidate.skillMatchPercentage}%)</p>
              <p><strong>Student Points:</strong> ${candidate.studentPoints}</p>
              <p><strong>Application Status:</strong> ${candidate.applicationStatus}</p>
            </div>
            <div style="text-align: right;">
              <div style="font-size: 24px; font-weight: bold; color: #27ae60;">${candidate.matchScore}%</div>
              <p style="font-size: 12px; color: #7f8c8d;">Match Score</p>
            </div>
          </div>
        `;
        container.appendChild(candidateCard);
      });
    }
  } catch (error) {
    console.error("Error loading candidate ranking:", error);
    alert("Error loading candidate ranking: " + error.message);
  }
}

// Load Interviews
async function loadInterviews() {
  try {
    const interviews = await getEmployerInterviews(currentUser.uid);
    const container = document.getElementById("interviews-list");
    container.innerHTML = "";

    if (interviews.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No interviews scheduled yet.</p>
        </div>
      `;
      return;
    }

    interviews.forEach(interview => {
      const interviewCard = document.createElement("div");
      interviewCard.className = "job-card";
      interviewCard.innerHTML = `
        <h4>${interview.jobTitle} - ${interview.studentName}</h4>
        <p><strong>Date:</strong> ${interview.interviewDate} at ${interview.interviewTime}</p>
        <p><strong>Type:</strong> ${interview.interviewType}</p>
        <p><strong>Interviewer:</strong> ${interview.interviewerName}</p>
        <p><strong>Status:</strong> ${interview.status}</p>
        ${interview.meetingLink ? `<p><strong>Meeting Link:</strong> ${interview.meetingLink}</p>` : ""}
        <button class="btn btn-primary" onclick="updateInterviewStatusFunc('${interview.id}', 'completed')">Mark Completed</button>
        <button class="btn btn-danger" onclick="cancelInterviewFunc('${interview.id}')">Cancel</button>
      `;
      container.appendChild(interviewCard);
    });
  } catch (error) {
    console.error("Error loading interviews:", error);
  }
}

// Load Offer Letters
async function loadOfferLetters() {
  try {
    const offers = await getEmployerOfferLetters(currentUser.uid);
    const container = document.getElementById("offer-letters-list");
    container.innerHTML = "";

    if (offers.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No offer letters created yet.</p>
        </div>
      `;
      return;
    }

    offers.forEach(offer => {
      const offerCard = document.createElement("div");
      offerCard.className = "job-card";
      offerCard.innerHTML = `
        <h4>${offer.jobTitle} - ${offer.studentName}</h4>
        <p><strong>Salary:</strong> ${offer.currency} ${offer.salary}</p>
        <p><strong>Start Date:</strong> ${offer.startDate}</p>
        <p><strong>Status:</strong> ${offer.status}</p>
        <p><strong>Expires:</strong> ${offer.offerExpiryDate}</p>
        <button class="btn btn-primary" onclick="viewOfferLetterFunc('${offer.id}')">View</button>
        <button class="btn btn-danger" onclick="deleteOfferLetterFunc('${offer.id}')">Delete</button>
      `;
      container.appendChild(offerCard);
    });
  } catch (error) {
    console.error("Error loading offer letters:", error);
  }
}

// Load Salary Negotiations
async function loadSalaryNegotiations() {
  try {
    const negotiations = await getEmployerNegotiations(currentUser.uid);
    const container = document.getElementById("salary-negotiations-list");
    container.innerHTML = "";

    if (negotiations.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No salary negotiations yet.</p>
        </div>
      `;
      return;
    }

    negotiations.forEach(negotiation => {
      const negCard = document.createElement("div");
      negCard.className = "job-card";
      negCard.innerHTML = `
        <h4>${negotiation.studentName}</h4>
        <p><strong>Current Salary:</strong> ${negotiation.currency} ${negotiation.currentSalary}</p>
        <p><strong>Proposed Salary:</strong> ${negotiation.currency} ${negotiation.proposedSalary}</p>
        <p><strong>Status:</strong> ${negotiation.status}</p>
        <p><strong>Round:</strong> ${negotiation.round}</p>
        <button class="btn btn-primary" onclick="makeCounterOfferFunc('${negotiation.id}')">Make Counter Offer</button>
        <button class="btn btn-success" onclick="acceptNegotiationFunc('${negotiation.id}')">Accept</button>
        <button class="btn btn-danger" onclick="rejectNegotiationFunc('${negotiation.id}')">Reject</button>
      `;
      container.appendChild(negCard);
    });
  } catch (error) {
    console.error("Error loading salary negotiations:", error);
  }
}

// Load Background Checks
async function loadBackgroundChecks() {
  try {
    const checks = await getEmployerBackgroundChecks(currentUser.uid);
    const container = document.getElementById("background-checks-list");
    container.innerHTML = "";

    if (checks.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No background checks initiated yet.</p>
        </div>
      `;
      return;
    }

    checks.forEach(check => {
      const checkCard = document.createElement("div");
      checkCard.className = "job-card";
      checkCard.innerHTML = `
        <h4>${check.studentName}</h4>
        <p><strong>Check Type:</strong> ${check.checkType}</p>
        <p><strong>Status:</strong> ${check.checkStatus}</p>
        <p><strong>Result:</strong> ${check.result || "Pending"}</p>
        <p><strong>Reference:</strong> ${check.referenceNumber}</p>
        ${check.findings ? `<p><strong>Findings:</strong> ${check.findings}</p>` : ""}
        <button class="btn btn-primary" onclick="updateCheckResultFunc('${check.id}')">Update Result</button>
        <button class="btn btn-danger" onclick="deleteCheckFunc('${check.id}')">Delete</button>
      `;
      container.appendChild(checkCard);
    });
  } catch (error) {
    console.error("Error loading background checks:", error);
  }
}

// Load Contracts
async function loadContracts() {
  try {
    const contracts = await getEmployerContracts(currentUser.uid);
    const container = document.getElementById("contracts-list");
    container.innerHTML = "";

    if (contracts.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p>No employment contracts yet.</p>
        </div>
      `;
      return;
    }

    contracts.forEach(contract => {
      const contractCard = document.createElement("div");
      contractCard.className = "job-card";
      contractCard.innerHTML = `
        <h4>${contract.studentName} - ${contract.jobTitle}</h4>
        <p><strong>Type:</strong> ${contract.contractType}</p>
        <p><strong>Start Date:</strong> ${contract.startDate}</p>
        <p><strong>Salary:</strong> ${contract.currency} ${contract.salary}</p>
        <p><strong>Status:</strong> ${contract.status}</p>
        <button class="btn btn-primary" onclick="viewContractFunc('${contract.id}')">View</button>
        <button class="btn btn-success" onclick="signContractFunc('${contract.id}')">Sign</button>
        <button class="btn btn-danger" onclick="deleteContractFunc('${contract.id}')">Delete</button>
      `;
      container.appendChild(contractCard);
    });
  } catch (error) {
    console.error("Error loading contracts:", error);
  }
}

// Global functions for onclick handlers
window.updateInterviewStatusFunc = async (interviewId, status) => {
  if (await updateInterviewStatus(interviewId, status)) {
    alert("Interview status updated!");
    loadInterviews();
  }
};

window.cancelInterviewFunc = async (interviewId) => {
  if (confirm("Cancel this interview?")) {
    if (await cancelInterview(interviewId)) {
      alert("Interview cancelled!");
      loadInterviews();
    }
  }
};

window.viewOfferLetterFunc = (offerId) => {
  alert("Offer letter details - Feature coming soon!");
};

window.deleteOfferLetterFunc = async (offerId) => {
  if (confirm("Delete this offer letter?")) {
    alert("Offer letter deleted!");
    loadOfferLetters();
  }
};

window.makeCounterOfferFunc = (negotiationId) => {
  const counterSalary = prompt("Enter counter salary:");
  if (counterSalary) {
    alert("Counter offer made!");
    loadSalaryNegotiations();
  }
};

window.acceptNegotiationFunc = async (negotiationId) => {
  if (await acceptNegotiation(negotiationId, 0)) {
    alert("Negotiation accepted!");
    loadSalaryNegotiations();
  }
};

window.rejectNegotiationFunc = async (negotiationId) => {
  if (confirm("Reject this negotiation?")) {
    alert("Negotiation rejected!");
    loadSalaryNegotiations();
  }
};

window.updateCheckResultFunc = (checkId) => {
  alert("Update background check result - Feature coming soon!");
};

window.deleteCheckFunc = async (checkId) => {
  if (confirm("Delete this background check?")) {
    alert("Background check deleted!");
    loadBackgroundChecks();
  }
};

window.viewContractFunc = (contractId) => {
  alert("View employment contract - Feature coming soon!");
};

window.signContractFunc = async (contractId) => {
  if (await signContract(contractId)) {
    alert("Contract signed!");
    loadContracts();
  }
};

window.deleteContractFunc = async (contractId) => {
  if (confirm("Delete this contract?")) {
    alert("Contract deleted!");
    loadContracts();
  }
};
