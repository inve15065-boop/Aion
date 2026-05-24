import { auth, db } from "./firebase-config.js";
import { 
  collection, 
  getDocs, 
  addDoc, 
  doc, 
  getDoc,
  query,
  where,
  updateDoc
} from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Track job view
export async function trackJobView(jobId, userId) {
  try {
    await addDoc(collection(db, "job_views"), {
      jobId: jobId,
      userId: userId,
      viewedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error tracking job view:", error);
    return false;
  }
}

// Get job views count
export async function getJobViewsCount(jobId) {
  try {
    const viewsSnapshot = await getDocs(
      query(collection(db, "job_views"), where("jobId", "==", jobId))
    );

    return viewsSnapshot.size;
  } catch (error) {
    console.error("Error getting job views:", error);
    return 0;
  }
}

// Get job analytics
export async function getJobAnalytics(jobId) {
  try {
    const jobDoc = await getDoc(doc(db, "jobs", jobId));
    const job = jobDoc.data();

    // Get views
    const viewsSnapshot = await getDocs(
      query(collection(db, "job_views"), where("jobId", "==", jobId))
    );

    // Get applications
    const applicationsSnapshot = await getDocs(
      query(collection(db, "applications"), where("jobId", "==", jobId))
    );

    const applications = applicationsSnapshot.docs.map(doc => doc.data());
    const hiredCount = applications.filter(a => a.status === "hired").length;
    const rejectedCount = applications.filter(a => a.status === "rejected").length;
    const pendingCount = applications.filter(a => a.status === "pending").length;

    return {
      jobTitle: job.title,
      views: viewsSnapshot.size,
      applications: applications.length,
      hired: hiredCount,
      rejected: rejectedCount,
      pending: pendingCount,
      conversionRate: applications.length > 0 ? Math.round((hiredCount / applications.length) * 100) : 0,
      postedAt: job.postedAt,
      status: job.status
    };
  } catch (error) {
    console.error("Error getting job analytics:", error);
    return null;
  }
}

// Rank candidates for job
export async function rankCandidates(jobId) {
  try {
    const jobDoc = await getDoc(doc(db, "jobs", jobId));
    const job = jobDoc.data();
    const requiredSkills = job.requiredSkills;

    // Get applications for this job
    const applicationsSnapshot = await getDocs(
      query(collection(db, "applications"), where("jobId", "==", jobId))
    );

    const rankedCandidates = [];

    for (const appDoc of applicationsSnapshot.docs) {
      const application = appDoc.data();
      const studentDoc = await getDoc(doc(db, "users", application.studentId));
      const student = studentDoc.data();

      // Get student skills
      const enrollmentsSnapshot = await getDocs(
        query(collection(db, "enrollments"), where("userId", "==", application.studentId))
      );

      let studentSkills = [];
      let totalProgress = 0;

      for (const enrollmentDoc of enrollmentsSnapshot.docs) {
        const enrollment = enrollmentDoc.data();
        totalProgress += enrollment.progress || 0;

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

      // Calculate match score
      let matchScore = 0;
      let matchedSkills = 0;

      requiredSkills.forEach(requiredSkill => {
        const hasSkill = studentSkills.some(s => 
          s.name.toLowerCase().includes(requiredSkill.toLowerCase()) ||
          requiredSkill.toLowerCase().includes(s.name.toLowerCase())
        );

        if (hasSkill) {
          matchedSkills++;
          matchScore += 25; // 25 points per matched skill
        }
      });

      // Add progress score (max 25 points)
      const avgProgress = enrollmentsSnapshot.size > 0 ? totalProgress / enrollmentsSnapshot.size : 0;
      matchScore += (avgProgress / 100) * 25;

      // Add points score (max 25 points)
      const studentPoints = student.points || 0;
      matchScore += Math.min((studentPoints / 500) * 25, 25);

      rankedCandidates.push({
        applicationId: appDoc.id,
        studentId: application.studentId,
        studentName: student.name,
        studentEmail: student.email,
        matchScore: Math.round(matchScore),
        matchedSkills: matchedSkills,
        totalRequiredSkills: requiredSkills.length,
        skillMatchPercentage: Math.round((matchedSkills / requiredSkills.length) * 100),
        studentPoints: studentPoints,
        applicationStatus: application.status,
        appliedAt: application.appliedAt
      });
    }

    // Sort by match score descending
    rankedCandidates.sort((a, b) => b.matchScore - a.matchScore);

    return rankedCandidates;
  } catch (error) {
    console.error("Error ranking candidates:", error);
    return [];
  }
}

// Get employer job analytics
export async function getEmployerJobAnalytics(employerId) {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", employerId))
    );

    const jobAnalytics = [];
    let totalViews = 0;
    let totalApplications = 0;
    let totalHired = 0;

    for (const jobDoc of jobsSnapshot.docs) {
      const analytics = await getJobAnalytics(jobDoc.id);
      jobAnalytics.push({
        jobId: jobDoc.id,
        ...analytics
      });

      totalViews += analytics.views;
      totalApplications += analytics.applications;
      totalHired += analytics.hired;
    }

    return {
      jobs: jobAnalytics,
      summary: {
        totalJobs: jobsSnapshot.size,
        totalViews: totalViews,
        totalApplications: totalApplications,
        totalHired: totalHired,
        averageViewsPerJob: jobsSnapshot.size > 0 ? Math.round(totalViews / jobsSnapshot.size) : 0,
        averageApplicationsPerJob: jobsSnapshot.size > 0 ? Math.round(totalApplications / jobsSnapshot.size) : 0,
        conversionRate: totalApplications > 0 ? Math.round((totalHired / totalApplications) * 100) : 0
      }
    };
  } catch (error) {
    console.error("Error getting employer job analytics:", error);
    return null;
  }
}

// Get top candidates across all jobs
export async function getTopCandidates(employerId, limit = 10) {
  try {
    const jobsSnapshot = await getDocs(
      query(collection(db, "jobs"), where("employerId", "==", employerId))
    );

    const jobIds = jobsSnapshot.docs.map(doc => doc.id);

    const applicationsSnapshot = await getDocs(
      query(collection(db, "applications"), where("employerId", "==", employerId))
    );

    const candidateScores = new Map();

    for (const appDoc of applicationsSnapshot.docs) {
      const application = appDoc.data();
      const studentDoc = await getDoc(doc(db, "users", application.studentId));
      const student = studentDoc.data();

      if (!candidateScores.has(application.studentId)) {
        candidateScores.set(application.studentId, {
          studentId: application.studentId,
          studentName: student.name,
          studentEmail: student.email,
          studentPoints: student.points || 0,
          applicationCount: 0,
          hiredCount: 0,
          score: 0
        });
      }

      const candidate = candidateScores.get(application.studentId);
      candidate.applicationCount++;

      if (application.status === "hired") {
        candidate.hiredCount++;
      }

      // Calculate score
      candidate.score = (candidate.hiredCount * 100) + (candidate.studentPoints * 0.1);
    }

    // Sort by score
    const topCandidates = Array.from(candidateScores.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return topCandidates;
  } catch (error) {
    console.error("Error getting top candidates:", error);
    return [];
  }
}
