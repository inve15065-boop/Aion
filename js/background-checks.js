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

// Initiate background check
export async function initiateBackgroundCheck(applicationId, checkData) {
  try {
    const backgroundCheck = await addDoc(collection(db, "background_checks"), {
      applicationId: applicationId,
      employerId: checkData.employerId,
      studentId: checkData.studentId,
      jobId: checkData.jobId,
      checkType: checkData.checkType, // criminal, credit, employment_verification, education_verification
      checkStatus: "initiated",
      initiatedAt: new Date().toISOString(),
      completedAt: null,
      result: null, // passed, failed, pending
      findings: "",
      notes: checkData.notes || "",
      externalProvider: checkData.externalProvider || "internal",
      referenceNumber: generateReferenceNumber()
    });

    // Update application status
    await updateDoc(doc(db, "applications", applicationId), {
      backgroundCheckStatus: "initiated"
    });

    return backgroundCheck.id;
  } catch (error) {
    console.error("Error initiating background check:", error);
    return null;
  }
}

// Generate reference number
function generateReferenceNumber() {
  return `BGC-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
}

// Get background checks for employer
export async function getEmployerBackgroundChecks(employerId) {
  try {
    const checksSnapshot = await getDocs(
      query(collection(db, "background_checks"), where("employerId", "==", employerId))
    );

    const checks = [];
    for (const checkDoc of checksSnapshot.docs) {
      const check = checkDoc.data();
      const studentDoc = await getDoc(doc(db, "users", check.studentId));

      checks.push({
        id: checkDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        ...check
      });
    }

    return checks;
  } catch (error) {
    console.error("Error getting background checks:", error);
    return [];
  }
}

// Get background checks for student
export async function getStudentBackgroundChecks(studentId) {
  try {
    const checksSnapshot = await getDocs(
      query(collection(db, "background_checks"), where("studentId", "==", studentId))
    );

    const checks = [];
    for (const checkDoc of checksSnapshot.docs) {
      const check = checkDoc.data();
      checks.push({
        id: checkDoc.id,
        ...check
      });
    }

    return checks;
  } catch (error) {
    console.error("Error getting student background checks:", error);
    return [];
  }
}

// Update background check result
export async function updateBackgroundCheckResult(checkId, result, findings) {
  try {
    await updateDoc(doc(db, "background_checks", checkId), {
      result: result, // passed, failed, pending
      findings: findings,
      checkStatus: "completed",
      completedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error updating background check:", error);
    return false;
  }
}

// Get background check details
export async function getBackgroundCheckDetails(checkId) {
  try {
    const checkDoc = await getDoc(doc(db, "background_checks", checkId));
    
    if (!checkDoc.exists()) {
      return null;
    }

    return {
      id: checkDoc.id,
      ...checkDoc.data()
    };
  } catch (error) {
    console.error("Error getting background check details:", error);
    return null;
  }
}

// Get background check statistics
export async function getBackgroundCheckStatistics(employerId) {
  try {
    const checksSnapshot = await getDocs(
      query(collection(db, "background_checks"), where("employerId", "==", employerId))
    );

    const checks = checksSnapshot.docs.map(doc => doc.data());

    const initiated = checks.filter(c => c.checkStatus === "initiated").length;
    const completed = checks.filter(c => c.checkStatus === "completed").length;
    const passed = checks.filter(c => c.result === "passed").length;
    const failed = checks.filter(c => c.result === "failed").length;
    const pending = checks.filter(c => c.result === "pending").length;

    return {
      totalChecks: checks.length,
      initiated: initiated,
      completed: completed,
      passed: passed,
      failed: failed,
      pending: pending,
      passRate: completed > 0 ? Math.round((passed / completed) * 100) : 0,
      completionRate: checks.length > 0 ? Math.round((completed / checks.length) * 100) : 0
    };
  } catch (error) {
    console.error("Error getting background check statistics:", error);
    return null;
  }
}

// Get checks by type
export async function getChecksByType(employerId, checkType) {
  try {
    const checksSnapshot = await getDocs(
      query(
        collection(db, "background_checks"),
        where("employerId", "==", employerId),
        where("checkType", "==", checkType)
      )
    );

    const checks = [];
    for (const checkDoc of checksSnapshot.docs) {
      const check = checkDoc.data();
      const studentDoc = await getDoc(doc(db, "users", check.studentId));

      checks.push({
        id: checkDoc.id,
        studentName: studentDoc.data().name,
        ...check
      });
    }

    return checks;
  } catch (error) {
    console.error("Error getting checks by type:", error);
    return [];
  }
}

// Delete background check
export async function deleteBackgroundCheck(checkId) {
  try {
    await deleteDoc(doc(db, "background_checks", checkId));
    return true;
  } catch (error) {
    console.error("Error deleting background check:", error);
    return false;
  }
}
