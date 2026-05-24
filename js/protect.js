import { auth, db } from './firebase.js';

import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// PROTECT PAGE
export function protectPage(requiredRole) {

  onAuthStateChanged(auth, async (user) => {

    // ❌ Not logged in
    if (!user) {
      window.location.href = "../index.html";
      return;
    }

    // ✅ Get role
    const docSnap = await getDoc(doc(db, "users", user.uid));

    if (!docSnap.exists()) {
      window.location.href = "../index.html";
      return;
    }

    const role = docSnap.data().role;

    // ❌ Wrong role
    if (role !== requiredRole) {
      window.location.href = "../index.html";
      return;
    }

    console.log("Access granted:", role);
  });
}

// LOGOUT
export async function logout() {
  await signOut(auth);
  window.location.href = "../index.html";
}