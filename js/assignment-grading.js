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

// Create assignment
export async function createAssignment(trainerId, courseId, assignmentData) {
  try {
    const assignment = await addDoc(collection(db, "assignments"), {
      trainerId: trainerId,
      courseId: courseId,
      title: assignmentData.title,
      description: assignmentData.description,
      instructions: assignmentData.instructions,
      totalPoints: assignmentData.totalPoints,
      dueDate: assignmentData.dueDate,
      createdAt: new Date().toISOString(),
      status: "active"
    });

    return assignment.id;
  } catch (error) {
    console.error("Error creating assignment:", error);
    return null;
  }
}

// Submit assignment
export async function submitAssignment(studentId, assignmentId, submissionData) {
  try {
    const submission = await addDoc(collection(db, "submissions"), {
      studentId: studentId,
      assignmentId: assignmentId,
      content: submissionData.content,
      fileUrl: submissionData.fileUrl || null,
      submittedAt: new Date().toISOString(),
      status: "submitted",
      grade: null,
      feedback: null,
      gradedAt: null
    });

    return submission.id;
  } catch (error) {
    console.error("Error submitting assignment:", error);
    return null;
  }
}

// Grade submission
export async function gradeSubmission(submissionId, score, feedback) {
  try {
    await updateDoc(doc(db, "submissions", submissionId), {
      grade: score,
      feedback: feedback,
      status: "graded",
      gradedAt: new Date().toISOString()
    });

    // Get submission to award badge if perfect score
    const submissionDoc = await getDoc(doc(db, "submissions", submissionId));
    const submission = submissionDoc.data();

    const assignmentDoc = await getDoc(doc(db, "assignments", submission.assignmentId));
    const assignment = assignmentDoc.data();

    if (score === assignment.totalPoints) {
      // Award perfect score badge
      // await awardBadge(submission.studentId, "perfect_score");
    }

    return true;
  } catch (error) {
    console.error("Error grading submission:", error);
    return false;
  }
}

// Get submissions for assignment
export async function getAssignmentSubmissions(assignmentId) {
  try {
    const submissionsSnapshot = await getDocs(
      query(collection(db, "submissions"), where("assignmentId", "==", assignmentId))
    );

    const submissions = [];
    for (const submissionDoc of submissionsSnapshot.docs) {
      const submission = submissionDoc.data();
      const studentDoc = await getDoc(doc(db, "users", submission.studentId));
      
      submissions.push({
        id: submissionDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        ...submission
      });
    }

    return submissions;
  } catch (error) {
    console.error("Error getting submissions:", error);
    return [];
  }
}

// Get student submissions
export async function getStudentSubmissions(studentId, assignmentId = null) {
  try {
    let q;
    if (assignmentId) {
      q = query(
        collection(db, "submissions"),
        where("studentId", "==", studentId),
        where("assignmentId", "==", assignmentId)
      );
    } else {
      q = query(
        collection(db, "submissions"),
        where("studentId", "==", studentId)
      );
    }

    const submissionsSnapshot = await getDocs(q);
    return submissionsSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error getting student submissions:", error);
    return [];
  }
}

// Get assignment statistics
export async function getAssignmentStatistics(assignmentId) {
  try {
    const submissionsSnapshot = await getDocs(
      query(collection(db, "submissions"), where("assignmentId", "==", assignmentId))
    );

    const submissions = submissionsSnapshot.docs.map(doc => doc.data());
    const gradedSubmissions = submissions.filter(s => s.status === "graded");

    if (gradedSubmissions.length === 0) {
      return {
        totalSubmissions: submissions.length,
        gradedCount: 0,
        averageScore: 0,
        highestScore: 0,
        lowestScore: 0
      };
    }

    const scores = gradedSubmissions.map(s => s.grade);

    return {
      totalSubmissions: submissions.length,
      gradedCount: gradedSubmissions.length,
      averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      highestScore: Math.max(...scores),
      lowestScore: Math.min(...scores)
    };
  } catch (error) {
    console.error("Error getting assignment statistics:", error);
    return null;
  }
}

// Get pending submissions (not graded)
export async function getPendingSubmissions(trainerId) {
  try {
    // Get trainer's courses
    const coursesSnapshot = await getDocs(
      query(collection(db, "courses"), where("trainerId", "==", trainerId))
    );

    const courseIds = coursesSnapshot.docs.map(doc => doc.id);

    // Get assignments for those courses
    const assignmentsSnapshot = await getDocs(
      query(collection(db, "assignments"), where("courseId", "in", courseIds))
    );

    const assignmentIds = assignmentsSnapshot.docs.map(doc => doc.id);

    // Get ungraded submissions
    const submissionsSnapshot = await getDocs(
      query(collection(db, "submissions"), where("status", "==", "submitted"))
    );

    const pendingSubmissions = [];
    for (const submissionDoc of submissionsSnapshot.docs) {
      const submission = submissionDoc.data();
      
      if (assignmentIds.includes(submission.assignmentId)) {
        const studentDoc = await getDoc(doc(db, "users", submission.studentId));
        const assignmentDoc = await getDoc(doc(db, "assignments", submission.assignmentId));

        pendingSubmissions.push({
          id: submissionDoc.id,
          studentName: studentDoc.data().name,
          assignmentTitle: assignmentDoc.data().title,
          submittedAt: submission.submittedAt,
          ...submission
        });
      }
    }

    return pendingSubmissions;
  } catch (error) {
    console.error("Error getting pending submissions:", error);
    return [];
  }
}

// Delete assignment
export async function deleteAssignment(assignmentId) {
  try {
    await deleteDoc(doc(db, "assignments", assignmentId));
    return true;
  } catch (error) {
    console.error("Error deleting assignment:", error);
    return false;
  }
}
