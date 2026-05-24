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

// Create salary negotiation
export async function createSalaryNegotiation(offerLetterId, negotiationData) {
  try {
    const negotiation = await addDoc(collection(db, "salary_negotiations"), {
      offerLetterId: offerLetterId,
      employerId: negotiationData.employerId,
      studentId: negotiationData.studentId,
      currentSalary: negotiationData.currentSalary,
      proposedSalary: negotiationData.proposedSalary,
      currency: negotiationData.currency || "USD",
      reason: negotiationData.reason || "",
      status: "pending", // pending, accepted, rejected, counter_offered
      round: 1,
      createdAt: new Date().toISOString()
    });

    return negotiation.id;
  } catch (error) {
    console.error("Error creating salary negotiation:", error);
    return null;
  }
}

// Get negotiations for employer
export async function getEmployerNegotiations(employerId) {
  try {
    const negotiationsSnapshot = await getDocs(
      query(collection(db, "salary_negotiations"), where("employerId", "==", employerId))
    );

    const negotiations = [];
    for (const negDoc of negotiationsSnapshot.docs) {
      const negotiation = negDoc.data();
      const studentDoc = await getDoc(doc(db, "users", negotiation.studentId));

      negotiations.push({
        id: negDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        ...negotiation
      });
    }

    return negotiations;
  } catch (error) {
    console.error("Error getting negotiations:", error);
    return [];
  }
}

// Get negotiations for student
export async function getStudentNegotiations(studentId) {
  try {
    const negotiationsSnapshot = await getDocs(
      query(collection(db, "salary_negotiations"), where("studentId", "==", studentId))
    );

    const negotiations = [];
    for (const negDoc of negotiationsSnapshot.docs) {
      const negotiation = negDoc.data();
      negotiations.push({
        id: negDoc.id,
        ...negotiation
      });
    }

    return negotiations;
  } catch (error) {
    console.error("Error getting student negotiations:", error);
    return [];
  }
}

// Make counter offer
export async function makeCounterOffer(negotiationId, counterSalary) {
  try {
    const negDoc = await getDoc(doc(db, "salary_negotiations", negotiationId));
    const negotiation = negDoc.data();

    await updateDoc(doc(db, "salary_negotiations", negotiationId), {
      status: "counter_offered",
      counterSalary: counterSalary,
      round: negotiation.round + 1,
      lastUpdated: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error making counter offer:", error);
    return false;
  }
}

// Accept negotiation
export async function acceptNegotiation(negotiationId, finalSalary) {
  try {
    await updateDoc(doc(db, "salary_negotiations", negotiationId), {
      status: "accepted",
      finalSalary: finalSalary,
      acceptedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error accepting negotiation:", error);
    return false;
  }
}

// Reject negotiation
export async function rejectNegotiation(negotiationId) {
  try {
    await updateDoc(doc(db, "salary_negotiations", negotiationId), {
      status: "rejected",
      rejectedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error rejecting negotiation:", error);
    return false;
  }
}

// Get negotiation history
export async function getNegotiationHistory(negotiationId) {
  try {
    const negDoc = await getDoc(doc(db, "salary_negotiations", negotiationId));
    
    if (!negDoc.exists()) {
      return null;
    }

    return {
      id: negDoc.id,
      ...negDoc.data()
    };
  } catch (error) {
    console.error("Error getting negotiation history:", error);
    return null;
  }
}

// Get negotiation statistics
export async function getNegotiationStatistics(employerId) {
  try {
    const negotiationsSnapshot = await getDocs(
      query(collection(db, "salary_negotiations"), where("employerId", "==", employerId))
    );

    const negotiations = negotiationsSnapshot.docs.map(doc => doc.data());

    const pending = negotiations.filter(n => n.status === "pending").length;
    const accepted = negotiations.filter(n => n.status === "accepted").length;
    const rejected = negotiations.filter(n => n.status === "rejected").length;
    const counterOffered = negotiations.filter(n => n.status === "counter_offered").length;

    const totalSalaryIncreases = negotiations
      .filter(n => n.status === "accepted")
      .reduce((sum, n) => sum + (n.finalSalary - n.currentSalary), 0);

    return {
      totalNegotiations: negotiations.length,
      pending: pending,
      accepted: accepted,
      rejected: rejected,
      counterOffered: counterOffered,
      acceptanceRate: negotiations.length > 0 ? Math.round((accepted / negotiations.length) * 100) : 0,
      totalSalaryIncreases: totalSalaryIncreases,
      averageIncrease: accepted > 0 ? Math.round(totalSalaryIncreases / accepted) : 0
    };
  } catch (error) {
    console.error("Error getting negotiation statistics:", error);
    return null;
  }
}

// Delete negotiation
export async function deleteNegotiation(negotiationId) {
  try {
    await deleteDoc(doc(db, "salary_negotiations", negotiationId));
    return true;
  } catch (error) {
    console.error("Error deleting negotiation:", error);
    return false;
  }
}
