import { auth, db } from "./firebase-config.js";
import { signInWithEmailAndPassword, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

const loginBtn = document.getElementById("login-btn");
const errorMsg = document.getElementById("error-msg");
const loading = document.getElementById("loading");

// Check if already logged in
onAuthStateChanged(auth, async (user) => {
  if (user) {
    try {
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (userDoc.exists()) {
        const role = userDoc.data().role;
        redirectToDashboard(role);
      }
    } catch (error) {
      console.error("Error checking user:", error);
    }
  }
});

loginBtn.addEventListener("click", async () => {
  errorMsg.style.display = "none";
  errorMsg.textContent = "";

  const email = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    errorMsg.textContent = "Please enter email and password";
    errorMsg.style.display = "block";
    return;
  }

  loading.style.display = "block";
  loginBtn.disabled = true;

  try {
    // Sign in with Firebase Auth
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Get user role from Firestore
    const userDoc = await getDoc(doc(db, "users", user.uid));

    if (!userDoc.exists()) {
      errorMsg.textContent = "User profile not found. Please contact support.";
      errorMsg.style.display = "block";
      loading.style.display = "none";
      loginBtn.disabled = false;
      return;
    }

    const userData = userDoc.data();
    const role = userData.role;

    // Redirect based on role
    redirectToDashboard(role);

  } catch (error) {
    loading.style.display = "none";
    loginBtn.disabled = false;

    let errorMessage = error.message;

    if (error.code === "auth/user-not-found") {
      errorMessage = "Email not found. Please register first.";
    } else if (error.code === "auth/wrong-password") {
      errorMessage = "Incorrect password.";
    } else if (error.code === "auth/invalid-email") {
      errorMessage = "Invalid email format.";
    } else if (error.code === "auth/too-many-requests") {
      errorMessage = "Too many login attempts. Please try again later.";
    }

    errorMsg.textContent = errorMessage;
    errorMsg.style.display = "block";
  }
});

function redirectToDashboard(role) {
  if (role === "admin") {
    window.location.href = "dashboard/admin.html";
  } else if (role === "student") {
    window.location.href = "dashboard/student.html";
  } else if (role === "trainer") {
    window.location.href = "dashboard/trainer.html";
  } else if (role === "employer") {
    window.location.href = "dashboard/employer.html";
  } else if (role === "coo") {
    window.location.href = "dashboard/coo.html";
  } else {
    errorMsg.textContent = "Invalid role. Please contact support.";
    errorMsg.style.display = "block";
  }
}
