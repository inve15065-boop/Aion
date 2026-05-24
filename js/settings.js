/**
 * Shared Settings Module
 * Handles profile updates and role changes for all dashboards.
 * Role change is only available to: student, employer
 * Admin, trainer, coo cannot self-change role.
 */
import { auth, db } from "./firebase-config.js";
import { updateEmail, reauthenticateWithCredential, EmailAuthProvider, updatePassword } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { doc, getDoc, updateDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";

// Roles that are allowed to change their own role
const SELF_CHANGE_ROLES = ["student", "employer", "trainer"];

// Available target roles for each role (can't switch to admin/coo)
const AVAILABLE_SWITCH_ROLES = {
  student:  ["employer", "trainer"],
  employer: ["student", "trainer"],
  trainer:  ["student", "employer"]
};

// Where each role redirects after login
const ROLE_DASHBOARDS = {
  student:  "../dashboard/student.html",
  employer: "../dashboard/employer.html",
  trainer:  "../dashboard/trainer.html",
  admin:    "../dashboard/admin.html",
  coo:      "../dashboard/coo.html"
};

/**
 * Initialize the settings section.
 * Call this once after auth is confirmed and currentUser is set.
 * @param {object} currentUser - Firebase auth user
 * @param {string} currentRole - The user's current role string
 */
export async function initSettings(currentUser, currentRole) {
  if (!currentUser) return;

  // Populate current values
  const userDoc = await getDoc(doc(db, "users", currentUser.uid));
  if (!userDoc.exists()) return;
  const data = userDoc.data();

  const nameEl = document.getElementById("settings-name");
  const emailEl = document.getElementById("settings-email");
  const roleEl = document.getElementById("settings-role-display");
  const roleChangeSection = document.getElementById("settings-role-change-section");
  const newRoleEl = document.getElementById("settings-new-role");

  if (nameEl) nameEl.value = data.name || "";
  if (emailEl) emailEl.value = data.email || currentUser.email || "";
  if (roleEl) roleEl.textContent = capitalize(currentRole);

  // Show role change only for student/employer/trainer
  if (roleChangeSection) {
    if (SELF_CHANGE_ROLES.includes(currentRole)) {
      roleChangeSection.style.display = "block";
      if (newRoleEl) {
        const targets = AVAILABLE_SWITCH_ROLES[currentRole] || [];
        newRoleEl.innerHTML = targets
          .map(r => `<option value="${r}">${capitalize(r)}</option>`)
          .join("");
      }
    } else {
      roleChangeSection.style.display = "none";
    }
  }

  // Save profile button
  const saveProfileBtn = document.getElementById("settings-save-profile-btn");
  if (saveProfileBtn) {
    // Remove old listeners by cloning
    const fresh = saveProfileBtn.cloneNode(true);
    saveProfileBtn.parentNode.replaceChild(fresh, saveProfileBtn);
    fresh.addEventListener("click", () => saveProfile(currentUser, currentRole));
  }

  // Change password button
  const changePassBtn = document.getElementById("settings-change-password-btn");
  if (changePassBtn) {
    const fresh = changePassBtn.cloneNode(true);
    changePassBtn.parentNode.replaceChild(fresh, changePassBtn);
    fresh.addEventListener("click", () => changePassword(currentUser));
  }

  // Change role button
  const changeRoleBtn = document.getElementById("settings-change-role-btn");
  if (changeRoleBtn) {
    const fresh = changeRoleBtn.cloneNode(true);
    changeRoleBtn.parentNode.replaceChild(fresh, changeRoleBtn);
    fresh.addEventListener("click", () => changeRole(currentUser, currentRole));
  }
}

async function saveProfile(currentUser, currentRole) {
  const name = document.getElementById("settings-name")?.value.trim();
  const msg = document.getElementById("settings-profile-msg");

  if (!name) {
    showMsg(msg, "Name cannot be empty.", "error");
    return;
  }

  showMsg(msg, "Saving...", "info");

  try {
    await updateDoc(doc(db, "users", currentUser.uid), { name });

    // Update the display name in the header if it exists
    const nameDisplayIds = ["student-name", "employer-name", "trainer-name", "admin-name", "coo-name", "user-name"];
    nameDisplayIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = name;
    });

    showMsg(msg, "✅ Profile updated.", "success");
  } catch (err) {
    showMsg(msg, "Error: " + err.message, "error");
  }
}

async function changePassword(currentUser) {
  const currentPass = document.getElementById("settings-current-password")?.value;
  const newPass = document.getElementById("settings-new-password")?.value;
  const confirmPass = document.getElementById("settings-confirm-password")?.value;
  const msg = document.getElementById("settings-password-msg");

  if (!currentPass || !newPass || !confirmPass) {
    showMsg(msg, "All password fields are required.", "error");
    return;
  }
  if (newPass.length < 6) {
    showMsg(msg, "New password must be at least 6 characters.", "error");
    return;
  }
  if (newPass !== confirmPass) {
    showMsg(msg, "New passwords do not match.", "error");
    return;
  }

  showMsg(msg, "Verifying...", "info");

  try {
    const credential = EmailAuthProvider.credential(currentUser.email, currentPass);
    await reauthenticateWithCredential(currentUser, credential);
    await updatePassword(currentUser, newPass);

    // Clear fields
    document.getElementById("settings-current-password").value = "";
    document.getElementById("settings-new-password").value = "";
    document.getElementById("settings-confirm-password").value = "";

    showMsg(msg, "✅ Password changed successfully.", "success");
  } catch (err) {
    if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") {
      showMsg(msg, "Current password is incorrect.", "error");
    } else {
      showMsg(msg, "Error: " + err.message, "error");
    }
  }
}

async function changeRole(currentUser, currentRole) {
  const newRole = document.getElementById("settings-new-role")?.value;
  const msg = document.getElementById("settings-role-msg");

  if (!newRole) {
    showMsg(msg, "Please select a role.", "error");
    return;
  }
  if (newRole === currentRole) {
    showMsg(msg, "You already have this role.", "error");
    return;
  }
  const allowed = AVAILABLE_SWITCH_ROLES[currentRole] || [];
  if (!allowed.includes(newRole)) {
    showMsg(msg, "Invalid role selection.", "error");
    return;
  }

  const confirmed = confirm(
    `Switch your role from "${capitalize(currentRole)}" to "${capitalize(newRole)}"?\n\nYou will be redirected to the ${capitalize(newRole)} dashboard.`
  );
  if (!confirmed) return;

  showMsg(msg, "Updating role...", "info");

  try {
    await updateDoc(doc(db, "users", currentUser.uid), { role: newRole });
    showMsg(msg, "✅ Role updated. Redirecting...", "success");

    setTimeout(() => {
      window.location.href = ROLE_DASHBOARDS[newRole];
    }, 1200);
  } catch (err) {
    showMsg(msg, "Error: " + err.message, "error");
  }
}

function showMsg(el, text, type) {
  if (!el) return;
  el.textContent = text;
  el.className = "settings-msg settings-msg-" + type;
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}
