import { auth, db } from "./firebase-config.js";
import { createUserWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { doc, setDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Role is determined by which page loaded this script.
// register.html        → student
// register-trainer.html  → trainer
// register-employer.html → employer
const PAGE_ROLE_MAP = {
  "register.html":          "student",
  "register-trainer.html":  "trainer",
  "register-employer.html": "employer",
  "register-admin.html":    "admin",
  "register-coo.html":      "coo"
};

const pageName = window.location.pathname.split("/").pop() || "register.html";
const ROLE = PAGE_ROLE_MAP[pageName] || "student";

const registerBtn = document.getElementById("register-btn");
const loading     = document.getElementById("loading");
const successMsg  = document.getElementById("success-msg");

registerBtn.addEventListener("click", async () => {
  // Clear previous errors
  document.querySelectorAll(".error").forEach(el => {
    el.style.display = "none";
    el.textContent = "";
  });

  const name     = document.getElementById("reg-name").value.trim();
  const email    = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;

  let hasError = false;

  if (!name) {
    showFieldError("name-error", "Name is required");
    hasError = true;
  }
  if (!email || !email.includes("@")) {
    showFieldError("email-error", email ? "Invalid email format" : "Email is required");
    hasError = true;
  }
  if (!password || password.length < 6) {
    showFieldError("password-error", "Password must be at least 6 characters");
    hasError = true;
  }

  if (hasError) return;

  loading.style.display = "block";
  registerBtn.disabled = true;

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    await setDoc(doc(db, "users", user.uid), {
      uid:       user.uid,
      name:      name,
      email:     email,
      role:      ROLE,
      createdAt: new Date().toISOString(),
      status:    "active"
    });

    loading.style.display = "none";
    successMsg.style.display = "block";

    setTimeout(() => {
      window.location.href = "login.html";
    }, 1800);

  } catch (error) {
    loading.style.display = "none";
    registerBtn.disabled = false;

    if (error.code === "auth/email-already-in-use") {
      showFieldError("email-error", "This email is already registered");
    } else if (error.code === "auth/weak-password") {
      showFieldError("password-error", "Password is too weak");
    } else {
      showFieldError("password-error", "Error: " + error.message);
    }
  }
});

function showFieldError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.style.display = "block";
}
