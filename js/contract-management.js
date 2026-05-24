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

// Create employment contract
export async function createEmploymentContract(applicationId, contractData) {
  try {
    const contract = await addDoc(collection(db, "employment_contracts"), {
      applicationId: applicationId,
      employerId: contractData.employerId,
      studentId: contractData.studentId,
      jobId: contractData.jobId,
      jobTitle: contractData.jobTitle,
      companyName: contractData.companyName,
      startDate: contractData.startDate,
      endDate: contractData.endDate || null, // null for permanent
      contractType: contractData.contractType, // permanent, fixed-term, contract
      salary: contractData.salary,
      currency: contractData.currency || "USD",
      workingHours: contractData.workingHours || "40 hours/week",
      location: contractData.location,
      reportingTo: contractData.reportingTo,
      responsibilities: contractData.responsibilities,
      benefits: contractData.benefits || [],
      leavePolicy: contractData.leavePolicy || "",
      terminationClause: contractData.terminationClause || "",
      confidentialityClause: contractData.confidentialityClause || "",
      nonCompeteClause: contractData.nonCompeteClause || "",
      additionalTerms: contractData.additionalTerms || "",
      status: "draft", // draft, pending_signature, signed, active, terminated
      createdAt: new Date().toISOString(),
      signedAt: null,
      terminatedAt: null,
      terminationReason: null
    });

    return contract.id;
  } catch (error) {
    console.error("Error creating employment contract:", error);
    return null;
  }
}

// Get contracts for employer
export async function getEmployerContracts(employerId) {
  try {
    const contractsSnapshot = await getDocs(
      query(collection(db, "employment_contracts"), where("employerId", "==", employerId))
    );

    const contracts = [];
    for (const contractDoc of contractsSnapshot.docs) {
      const contract = contractDoc.data();
      const studentDoc = await getDoc(doc(db, "users", contract.studentId));

      contracts.push({
        id: contractDoc.id,
        studentName: studentDoc.data().name,
        studentEmail: studentDoc.data().email,
        ...contract
      });
    }

    return contracts;
  } catch (error) {
    console.error("Error getting contracts:", error);
    return [];
  }
}

// Get contracts for student
export async function getStudentContracts(studentId) {
  try {
    const contractsSnapshot = await getDocs(
      query(collection(db, "employment_contracts"), where("studentId", "==", studentId))
    );

    const contracts = [];
    for (const contractDoc of contractsSnapshot.docs) {
      const contract = contractDoc.data();
      contracts.push({
        id: contractDoc.id,
        ...contract
      });
    }

    return contracts;
  } catch (error) {
    console.error("Error getting student contracts:", error);
    return [];
  }
}

// Sign contract
export async function signContract(contractId) {
  try {
    await updateDoc(doc(db, "employment_contracts", contractId), {
      status: "signed",
      signedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error signing contract:", error);
    return false;
  }
}

// Activate contract
export async function activateContract(contractId) {
  try {
    await updateDoc(doc(db, "employment_contracts", contractId), {
      status: "active",
      activatedAt: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error activating contract:", error);
    return false;
  }
}

// Terminate contract
export async function terminateContract(contractId, reason) {
  try {
    await updateDoc(doc(db, "employment_contracts", contractId), {
      status: "terminated",
      terminatedAt: new Date().toISOString(),
      terminationReason: reason
    });

    return true;
  } catch (error) {
    console.error("Error terminating contract:", error);
    return false;
  }
}

// Update contract
export async function updateContract(contractId, updates) {
  try {
    await updateDoc(doc(db, "employment_contracts", contractId), {
      ...updates,
      lastUpdated: new Date().toISOString()
    });

    return true;
  } catch (error) {
    console.error("Error updating contract:", error);
    return false;
  }
}

// Get contract details
export async function getContractDetails(contractId) {
  try {
    const contractDoc = await getDoc(doc(db, "employment_contracts", contractId));
    
    if (!contractDoc.exists()) {
      return null;
    }

    return {
      id: contractDoc.id,
      ...contractDoc.data()
    };
  } catch (error) {
    console.error("Error getting contract details:", error);
    return null;
  }
}

// Generate contract PDF template
export function generateContractTemplate(contractData, studentName) {
  const content = `
EMPLOYMENT CONTRACT

This Employment Contract ("Contract") is entered into as of ${new Date().toLocaleDateString()}

BETWEEN:
${contractData.companyName} ("Employer")

AND:
${studentName} ("Employee")

1. POSITION AND DUTIES
The Employee agrees to work as a ${contractData.jobTitle} at ${contractData.location}.
The Employee will report to ${contractData.reportingTo}.

Responsibilities:
${contractData.responsibilities}

2. EMPLOYMENT TERMS
- Employment Type: ${contractData.contractType}
- Start Date: ${contractData.startDate}
- End Date: ${contractData.endDate || "Permanent"}
- Working Hours: ${contractData.workingHours}

3. COMPENSATION
- Salary: ${contractData.currency} ${contractData.salary} per annum
- Payment: Monthly

4. BENEFITS
${contractData.benefits.map(b => `- ${b}`).join('\n')}

5. LEAVE POLICY
${contractData.leavePolicy}

6. CONFIDENTIALITY
${contractData.confidentialityClause}

7. NON-COMPETE CLAUSE
${contractData.nonCompeteClause}

8. TERMINATION
${contractData.terminationClause}

9. ADDITIONAL TERMS
${contractData.additionalTerms}

By signing below, both parties agree to the terms and conditions of this Employment Contract.

Employee Signature: _________________ Date: _________

Employer Signature: _________________ Date: _________
  `;

  return content;
}

// Get contract statistics
export async function getContractStatistics(employerId) {
  try {
    const contractsSnapshot = await getDocs(
      query(collection(db, "employment_contracts"), where("employerId", "==", employerId))
    );

    const contracts = contractsSnapshot.docs.map(doc => doc.data());

    const draft = contracts.filter(c => c.status === "draft").length;
    const pendingSignature = contracts.filter(c => c.status === "pending_signature").length;
    const signed = contracts.filter(c => c.status === "signed").length;
    const active = contracts.filter(c => c.status === "active").length;
    const terminated = contracts.filter(c => c.status === "terminated").length;

    return {
      totalContracts: contracts.length,
      draft: draft,
      pendingSignature: pendingSignature,
      signed: signed,
      active: active,
      terminated: terminated,
      activeRate: contracts.length > 0 ? Math.round((active / contracts.length) * 100) : 0
    };
  } catch (error) {
    console.error("Error getting contract statistics:", error);
    return null;
  }
}

// Delete contract
export async function deleteContract(contractId) {
  try {
    await deleteDoc(doc(db, "employment_contracts", contractId));
    return true;
  } catch (error) {
    console.error("Error deleting contract:", error);
    return false;
  }
}
