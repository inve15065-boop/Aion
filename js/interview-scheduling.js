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

// Schedule interview
export async function scheduleInterview(applicationId, interviewData) {
  try {
    const interview = await addDoc(collection(db, "interviews"), {
      applicationId: applicationId,
      employerId: interviewData.employerId,
      studentId: interviewData.studentId,
      jobId: interviewData.jobId,
      interviewDate: interviewData.interviewDate,
      interviewTime: interviewData.interviewTime,
      interviewType: interviewData.interviewType, // phone, video, in-person
      interviewerName: interviewData.interviewerName,
      interviewerEmail: interviewData.interviewerEmail,
      meetingLink: interviewData.meetingLink || null,
      location: interviewData.location || null,
      notes: interviewData.notes || "",
      status: "scheduled",
      createdAt: new Date().toISOString()
    });

    // Update application status
    await updateDoc(doc(db, "applications", applicationId), {
      status: "interview_scheduled"
    });

    return interview.id;
  } catch (error) {
    console.error("Error scheduling interview:", error);
    return null;
  }
}

// Get interviews for employer
export async function getEmployerInterviews(employerId) {
  try {
    const interviewsSnapshot = await getDocs(
      query(collection(db, "interviews"), where("employerId", "==", employerId))
    );

    const interviews = [];
    for (const interviewDoc of interviewsSnapshot.docs) {
      const interview = interviewDoc.data();
      const studentDoc = await getDoc(doc(db, "users", interview.studentId));
      const jobDoc = await getDoc(doc(db, "jobs", interview.jobId));

      interviews.push({
        id: interviewDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        jobTitle: jobDoc.data().title,
        ...interview
      });
    }

    return interviews;
  } catch (error) {
    console.error("Error getting interviews:", error);
    return [];
  }
}

// Get interviews for student
export async function getStudentInterviews(studentId) {
  try {
    const interviewsSnapshot = await getDocs(
      query(collection(db, "interviews"), where("studentId", "==", studentId))
    );

    const interviews = [];
    for (const interviewDoc of interviewsSnapshot.docs) {
      const interview = interviewDoc.data();
      const jobDoc = await getDoc(doc(db, "jobs", interview.jobId));

      interviews.push({
        id: interviewDoc.id,
        jobTitle: jobDoc.data().title,
        ...interview
      });
    }

    return interviews;
  } catch (error) {
    console.error("Error getting student interviews:", error);
    return [];
  }
}

// Update interview status
export async function updateInterviewStatus(interviewId, newStatus) {
  try {
    await updateDoc(doc(db, "interviews", interviewId), {
      status: newStatus,
      updatedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error updating interview status:", error);
    return false;
  }
}

// Cancel interview
export async function cancelInterview(interviewId) {
  try {
    await updateDoc(doc(db, "interviews", interviewId), {
      status: "cancelled",
      cancelledAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error cancelling interview:", error);
    return false;
  }
}

// Get interview statistics
export async function getInterviewStatistics(employerId) {
  try {
    const interviewsSnapshot = await getDocs(
      query(collection(db, "interviews"), where("employerId", "==", employerId))
    );

    const interviews = interviewsSnapshot.docs.map(doc => doc.data());

    const scheduled = interviews.filter(i => i.status === "scheduled").length;
    const completed = interviews.filter(i => i.status === "completed").length;
    const cancelled = interviews.filter(i => i.status === "cancelled").length;

    return {
      totalInterviews: interviews.length,
      scheduled: scheduled,
      completed: completed,
      cancelled: cancelled,
      completionRate: interviews.length > 0 ? Math.round((completed / interviews.length) * 100) : 0
    };
  } catch (error) {
    console.error("Error getting interview statistics:", error);
    return null;
  }
}

// Delete interview
export async function deleteInterview(interviewId) {
  try {
    await deleteDoc(doc(db, "interviews", interviewId));
    return true;
  } catch (error) {
    console.error("Error deleting interview:", error);
    return false;
  }
}
