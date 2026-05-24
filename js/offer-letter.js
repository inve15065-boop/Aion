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

// Generate offer letter
export async function generateOfferLetter(applicationId, offerData) {
  try {
    const offerLetter = await addDoc(collection(db, "offer_letters"), {
      applicationId: applicationId,
      employerId: offerData.employerId,
      studentId: offerData.studentId,
      jobId: offerData.jobId,
      jobTitle: offerData.jobTitle,
      companyName: offerData.companyName,
      salary: offerData.salary,
      currency: offerData.currency || "USD",
      jobType: offerData.jobType, // full-time, part-time, contract
      startDate: offerData.startDate,
      benefits: offerData.benefits || [],
      responsibilities: offerData.responsibilities || "",
      reportingTo: offerData.reportingTo || "",
      location: offerData.location || "",
      offerExpiryDate: offerData.offerExpiryDate,
      additionalTerms: offerData.additionalTerms || "",
      status: "pending", // pending, accepted, rejected, expired
      createdAt: new Date().toISOString(),
      expiresAt: offerData.offerExpiryDate
    });

    // Update application status
    await updateDoc(doc(db, "applications", applicationId), {
      status: "offer_sent"
    });

    return offerLetter.id;
  } catch (error) {
    console.error("Error generating offer letter:", error);
    return null;
  }
}

// Get offer letters for employer
export async function getEmployerOfferLetters(employerId) {
  try {
    const offersSnapshot = await getDocs(
      query(collection(db, "offer_letters"), where("employerId", "==", employerId))
    );

    const offers = [];
    for (const offerDoc of offersSnapshot.docs) {
      const offer = offerDoc.data();
      const studentDoc = await getDoc(doc(db, "users", offer.studentId));

      offers.push({
        id: offerDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        ...offer
      });
    }

    return offers;
  } catch (error) {
    console.error("Error getting offer letters:", error);
    return [];
  }
}

// Get offer letters for student
export async function getStudentOfferLetters(studentId) {
  try {
    const offersSnapshot = await getDocs(
      query(collection(db, "offer_letters"), where("studentId", "==", studentId))
    );

    const offers = [];
    for (const offerDoc of offersSnapshot.docs) {
      const offer = offerDoc.data();
      offers.push({
        id: offerDoc.id,
        ...offer
      });
    }

    return offers;
  } catch (error) {
    console.error("Error getting student offer letters:", error);
    return [];
  }
}

// Accept offer letter
export async function acceptOfferLetter(offerLetterId, applicationId) {
  try {
    await updateDoc(doc(db, "offer_letters", offerLetterId), {
      status: "accepted",
      acceptedAt: new Date().toISOString()
    });

    // Update application status
    await updateDoc(doc(db, "applications", applicationId), {
      status: "hired"
    });

    return true;
  } catch (error) {
    console.error("Error accepting offer letter:", error);
    return false;
  }
}

// Reject offer letter
export async function rejectOfferLetter(offerLetterId, applicationId) {
  try {
    await updateDoc(doc(db, "offer_letters", offerLetterId), {
      status: "rejected",
      rejectedAt: new Date().toISOString()
    });

    // Update application status
    await updateDoc(doc(db, "applications", applicationId), {
      status: "rejected"
    });

    return true;
  } catch (error) {
    console.error("Error rejecting offer letter:", error);
    return false;
  }
}

// Generate offer letter PDF (template)
export function generateOfferLetterPDF(offerData, studentName) {
  const content = `
OFFER LETTER

Date: ${new Date().toLocaleDateString()}

Dear ${studentName},

We are pleased to extend an offer of employment for the position of ${offerData.jobTitle} at ${offerData.companyName}.

POSITION DETAILS:
- Job Title: ${offerData.jobTitle}
- Employment Type: ${offerData.jobType}
- Location: ${offerData.location}
- Start Date: ${offerData.startDate}
- Reporting To: ${offerData.reportingTo}

COMPENSATION:
- Salary: ${offerData.currency} ${offerData.salary} per annum

BENEFITS:
${offerData.benefits.map(b => `- ${b}`).join('\n')}

RESPONSIBILITIES:
${offerData.responsibilities}

ADDITIONAL TERMS:
${offerData.additionalTerms}

This offer is valid until ${offerData.offerExpiryDate}.

Please confirm your acceptance by signing and returning this letter.

Best regards,
${offerData.companyName}
  `;

  return content;
}

// Get offer letter statistics
export async function getOfferLetterStatistics(employerId) {
  try {
    const offersSnapshot = await getDocs(
      query(collection(db, "offer_letters"), where("employerId", "==", employerId))
    );

    const offers = offersSnapshot.docs.map(doc => doc.data());

    const pending = offers.filter(o => o.status === "pending").length;
    const accepted = offers.filter(o => o.status === "accepted").length;
    const rejected = offers.filter(o => o.status === "rejected").length;
    const expired = offers.filter(o => o.status === "expired").length;

    return {
      totalOffers: offers.length,
      pending: pending,
      accepted: accepted,
      rejected: rejected,
      expired: expired,
      acceptanceRate: offers.length > 0 ? Math.round((accepted / offers.length) * 100) : 0
    };
  } catch (error) {
    console.error("Error getting offer letter statistics:", error);
    return null;
  }
}

// Delete offer letter
export async function deleteOfferLetter(offerLetterId) {
  try {
    await deleteDoc(doc(db, "offer_letters", offerLetterId));
    return true;
  } catch (error) {
    console.error("Error deleting offer letter:", error);
    return false;
  }
}
