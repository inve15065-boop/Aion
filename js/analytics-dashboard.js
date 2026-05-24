import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { 
  collection, 
  getDocs, 
  doc, 
  getDoc,
  query,
  where
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

let currentUser = null;

// Initialize event listeners
function initializeEventListeners() {
  // Logout/Back button
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      window.location.href = "admin.html";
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

      if (sectionId === "users") loadUserAnalytics();
      else if (sectionId === "courses") loadCourseAnalytics();
      else if (sectionId === "jobs") loadJobAnalytics();
      else if (sectionId === "engagement") loadEngagementAnalytics();
    });
  });
}

// Check if user is admin
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "admin") {
    alert("Access denied. Admins only.");
    await signOut(auth);
    window.location.href = "../index.html";
    return;
  }

  currentUser = user;
  
  initializeEventListeners();
  
  loadOverviewAnalytics();
});

// Load Overview Analytics
async function loadOverviewAnalytics() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const applicationsSnapshot = await getDocs(collection(db, "applications"));

    const users = usersSnapshot.docs.map(doc => doc.data());
    const students = users.filter(u => u.role === "student");
    const trainers = users.filter(u => u.role === "trainer");
    const employers = users.filter(u => u.role === "employer");

    // Count active students (enrolled in courses)
    let activeStudents = 0;
    for (const student of students) {
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("userId", "==", student.uid))
      );
      if (enrollmentsSnapshot.size > 0) {
        activeStudents++;
      }
    }

    // Count job placements (hired applications)
    const hiredSnapshot = await getDocs(
      query(collection(db, "applications"), where("status", "==", "hired"))
    );

    document.getElementById("total-users").textContent = users.length;
    document.getElementById("active-students").textContent = activeStudents;
    document.getElementById("total-courses").textContent = coursesSnapshot.size;
    document.getElementById("job-placements").textContent = hiredSnapshot.size;

    // User Distribution Chart
    displayUserDistribution(users);

    // Enrollment Trend
    displayEnrollmentTrend();
  } catch (error) {
    console.error("Error loading overview analytics:", error);
  }
}

// Display User Distribution
function displayUserDistribution(users) {
  const students = users.filter(u => u.role === "student").length;
  const trainers = users.filter(u => u.role === "trainer").length;
  const employers = users.filter(u => u.role === "employer").length;
  const admins = users.filter(u => u.role === "admin").length;

  const maxValue = Math.max(students, trainers, employers, admins) || 1;

  const container = document.getElementById("user-distribution");
  container.innerHTML = `
    <div class="chart-bar">
      <div class="chart-label">Students</div>
      <div class="chart-bar-fill" style="width: ${(students / maxValue) * 100}%">${students}</div>
      <div class="chart-value">${students}</div>
    </div>
    <div class="chart-bar">
      <div class="chart-label">Trainers</div>
      <div class="chart-bar-fill" style="width: ${(trainers / maxValue) * 100}%; background: linear-gradient(90deg, #27ae60 0%, #229954 100%);">${trainers}</div>
      <div class="chart-value">${trainers}</div>
    </div>
    <div class="chart-bar">
      <div class="chart-label">Employers</div>
      <div class="chart-bar-fill" style="width: ${(employers / maxValue) * 100}%; background: linear-gradient(90deg, #f39c12 0%, #e67e22 100%);">${employers}</div>
      <div class="chart-value">${employers}</div>
    </div>
    <div class="chart-bar">
      <div class="chart-label">Admins</div>
      <div class="chart-bar-fill" style="width: ${(admins / maxValue) * 100}%; background: linear-gradient(90deg, #e74c3c 0%, #c0392b 100%);">${admins}</div>
      <div class="chart-value">${admins}</div>
    </div>
  `;
}

// Display Enrollment Trend
async function displayEnrollmentTrend() {
  try {
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const courses = coursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    const courseEnrollments = [];

    for (const course of courses) {
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("courseId", "==", course.id))
      );
      courseEnrollments.push({
        name: course.name,
        enrollments: enrollmentsSnapshot.size
      });
    }

    // Sort by enrollments and take top 5
    courseEnrollments.sort((a, b) => b.enrollments - a.enrollments);
    const topCourses = courseEnrollments.slice(0, 5);

    const maxEnrollments = Math.max(...topCourses.map(c => c.enrollments)) || 1;

    const container = document.getElementById("enrollment-trend");
    let html = "";

    topCourses.forEach(course => {
      html += `
        <div class="chart-bar">
          <div class="chart-label">${course.name.substring(0, 20)}</div>
          <div class="chart-bar-fill" style="width: ${(course.enrollments / maxEnrollments) * 100}%">${course.enrollments}</div>
          <div class="chart-value">${course.enrollments}</div>
        </div>
      `;
    });

    container.innerHTML = html;
  } catch (error) {
    console.error("Error loading enrollment trend:", error);
  }
}

// Load User Analytics
async function loadUserAnalytics() {
  try {
    const usersSnapshot = await getDocs(collection(db, "users"));
    const users = usersSnapshot.docs.map(doc => doc.data());

    const students = users.filter(u => u.role === "student").length;
    const trainers = users.filter(u => u.role === "trainer").length;
    const employers = users.filter(u => u.role === "employer").length;
    const admins = users.filter(u => u.role === "admin").length;

    document.getElementById("user-students").textContent = students;
    document.getElementById("user-trainers").textContent = trainers;
    document.getElementById("user-employers").textContent = employers;
    document.getElementById("user-admins").textContent = admins;

    // Load top students by points (based on certificates)
    loadTopStudents();
  } catch (error) {
    console.error("Error loading user analytics:", error);
  }
}

// Load Top Students
async function loadTopStudents() {
  try {
    const certificatesSnapshot = await getDocs(collection(db, "certificates"));
    const studentPoints = {};

    certificatesSnapshot.forEach(doc => {
      const cert = doc.data();
      if (!studentPoints[cert.userId]) {
        studentPoints[cert.userId] = 0;
      }
      studentPoints[cert.userId] += 10; // 10 points per certificate
    });

    const topStudents = [];
    for (const [userId, points] of Object.entries(studentPoints)) {
      const userDoc = await getDoc(doc(db, "users", userId));
      if (userDoc.exists()) {
        const enrollmentsSnapshot = await getDocs(
          query(collection(db, "enrollments"), where("userId", "==", userId))
        );
        
        const completedSnapshot = await getDocs(
          query(collection(db, "enrollments"), where("userId", "==", userId), where("completedAt", "!=", null))
        );

        topStudents.push({
          name: userDoc.data().name,
          points: points,
          coursesCompleted: completedSnapshot.size
        });
      }
    }

    topStudents.sort((a, b) => b.points - a.points);
    const top10 = topStudents.slice(0, 10);

    const tbody = document.getElementById("top-students-table");
    tbody.innerHTML = "";

    if (top10.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No data yet</td></tr>';
      return;
    }

    top10.forEach((student, index) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${student.name}</td>
        <td><span class="badge badge-success">${student.points} pts</span></td>
        <td>${student.coursesCompleted}</td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading top students:", error);
  }
}

// Load Course Analytics
async function loadCourseAnalytics() {
  try {
    const coursesSnapshot = await getDocs(collection(db, "courses"));
    const courses = coursesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    const courseStats = [];

    for (const course of courses) {
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("courseId", "==", course.id))
      );

      const completedSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("courseId", "==", course.id), where("completedAt", "!=", null))
      );

      let totalProgress = 0;
      enrollmentsSnapshot.forEach(doc => {
        totalProgress += doc.data().progress || 0;
      });

      const avgProgress = enrollmentsSnapshot.size > 0 ? Math.round(totalProgress / enrollmentsSnapshot.size) : 0;
      const completionRate = enrollmentsSnapshot.size > 0 ? Math.round((completedSnapshot.size / enrollmentsSnapshot.size) * 100) : 0;

      courseStats.push({
        name: course.name,
        enrollments: enrollmentsSnapshot.size,
        completionRate: completionRate,
        avgProgress: avgProgress
      });
    }

    // Sort by enrollments
    courseStats.sort((a, b) => b.enrollments - a.enrollments);

    const tbody = document.getElementById("popular-courses-table");
    tbody.innerHTML = "";

    if (courseStats.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No courses yet</td></tr>';
      return;
    }

    courseStats.forEach(course => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${course.name}</td>
        <td><span class="badge badge-info">${course.enrollments}</span></td>
        <td><span class="badge badge-success">${course.completionRate}%</span></td>
        <td>${course.avgProgress}%</td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading course analytics:", error);
  }
}

// Load Job Analytics
async function loadJobAnalytics() {
  try {
    const jobsSnapshot = await getDocs(collection(db, "jobs"));
    const applicationsSnapshot = await getDocs(collection(db, "applications"));

    const activeJobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("status", "==", "open"))
    );

    const hiredSnapshot = await getDocs(
      query(collection(db, "applications"), where("status", "==", "hired"))
    );

    const totalJobs = jobsSnapshot.size;
    const activeJobs = activeJobsSnapshot.size;
    const totalApplications = applicationsSnapshot.size;
    const placementRate = totalApplications > 0 ? Math.round((hiredSnapshot.size / totalApplications) * 100) : 0;

    document.getElementById("jobs-total").textContent = totalJobs;
    document.getElementById("jobs-active").textContent = activeJobs;
    document.getElementById("jobs-applications").textContent = totalApplications;
    document.getElementById("jobs-placement-rate").textContent = placementRate + "%";

    // Load top employers
    loadTopEmployers();
  } catch (error) {
    console.error("Error loading job analytics:", error);
  }
}

// Load Top Employers
async function loadTopEmployers() {
  try {
    const jobsSnapshot = await getDocs(collection(db, "jobs"));
    const applicationsSnapshot = await getDocs(collection(db, "applications"));

    const employerStats = {};

    jobsSnapshot.forEach(doc => {
      const job = doc.data();
      if (!employerStats[job.employerId]) {
        employerStats[job.employerId] = {
          jobsPosted: 0,
          applications: 0,
          hired: 0
        };
      }
      employerStats[job.employerId].jobsPosted++;
    });

    applicationsSnapshot.forEach(doc => {
      const app = doc.data();
      if (!employerStats[app.employerId]) {
        employerStats[app.employerId] = {
          jobsPosted: 0,
          applications: 0,
          hired: 0
        };
      }
      employerStats[app.employerId].applications++;
      if (app.status === "hired") {
        employerStats[app.employerId].hired++;
      }
    });

    const topEmployers = [];
    for (const [employerId, stats] of Object.entries(employerStats)) {
      const userDoc = await getDoc(doc(db, "users", employerId));
      if (userDoc.exists()) {
        topEmployers.push({
          name: userDoc.data().name,
          ...stats
        });
      }
    }

    topEmployers.sort((a, b) => b.jobsPosted - a.jobsPosted);
    const top10 = topEmployers.slice(0, 10);

    const tbody = document.getElementById("top-employers-table");
    tbody.innerHTML = "";

    if (top10.length === 0) {
      tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No data yet</td></tr>';
      return;
    }

    top10.forEach(employer => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${employer.name}</td>
        <td><span class="badge badge-info">${employer.jobsPosted}</span></td>
        <td><span class="badge badge-warning">${employer.applications}</span></td>
        <td><span class="badge badge-success">${employer.hired}</span></td>
      `;
      tbody.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading top employers:", error);
  }
}

// Load Engagement Analytics
async function loadEngagementAnalytics() {
  try {
    const skillsSnapshot = await getDocs(collection(db, "skills"));
    const jobsSnapshot = await getDocs(collection(db, "jobs"));

    const skillStats = {};

    // Count students with each skill
    skillsSnapshot.forEach(doc => {
      const skill = doc.data();
      if (!skillStats[skill.name]) {
        skillStats[skill.name] = {
          students: 0,
          jobDemand: 0
        };
      }
    });

    // Count job demand for each skill
    jobsSnapshot.forEach(doc => {
      const job = doc.data();
      job.requiredSkills.forEach(skill => {
        if (!skillStats[skill]) {
          skillStats[skill] = {
            students: 0,
            jobDemand: 0
          };
        }
        skillStats[skill].jobDemand++;
      });
    });

    // Count students with each skill
    const enrollmentsSnapshot = await getDocs(collection(db, "enrollments"));
    for (const enrollmentDoc of enrollmentsSnapshot.docs) {
      const enrollment = enrollmentDoc.data();
      const skillsForCourse = await getDocs(
        query(collection(db, "skills"), where("courseId", "==", enrollment.courseId))
      );

      skillsForCourse.forEach(skillDoc => {
        const skill = skillDoc.data();
        if (skillStats[skill.name]) {
          skillStats[skill.name].students++;
        }
      });
    }

    // Display skill demand chart
    const skillDemandArray = Object.entries(skillStats)
      .map(([name, stats]) => ({
        name,
        ...stats
      }))
      .sort((a, b) => b.jobDemand - a.jobDemand)
      .slice(0, 5);

    const maxDemand = Math.max(...skillDemandArray.map(s => s.jobDemand)) || 1;

    const container = document.getElementById("skill-demand");
    let html = "";

    skillDemandArray.forEach(skill => {
      html += `
        <div class="chart-bar">
          <div class="chart-label">${skill.name.substring(0, 20)}</div>
          <div class="chart-bar-fill" style="width: ${(skill.jobDemand / maxDemand) * 100}%">${skill.jobDemand}</div>
          <div class="chart-value">${skill.jobDemand}</div>
        </div>
      `;
    });

    container.innerHTML = html;

    // Load skills table
    loadSkillsTable(skillStats);
  } catch (error) {
    console.error("Error loading engagement analytics:", error);
  }
}

// Load Skills Table
function loadSkillsTable(skillStats) {
  const skillsArray = Object.entries(skillStats)
    .map(([name, stats]) => ({
      name,
      ...stats,
      matchRate: stats.students > 0 && stats.jobDemand > 0 ? Math.round((stats.students / stats.jobDemand) * 100) : 0
    }))
    .sort((a, b) => b.jobDemand - a.jobDemand)
    .slice(0, 10);

  const tbody = document.getElementById("skills-table");
  tbody.innerHTML = "";

  if (skillsArray.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #999;">No data yet</td></tr>';
    return;
  }

  skillsArray.forEach(skill => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${skill.name}</td>
      <td><span class="badge badge-info">${skill.students}</span></td>
      <td><span class="badge badge-warning">${skill.jobDemand}</span></td>
      <td><span class="badge badge-success">${skill.matchRate}%</span></td>
    `;
    tbody.appendChild(row);
  });
}
