import { auth, db } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";

// Register
document.getElementById("register-btn").addEventListener("click", async () => {
  const name = document.getElementById("reg-name").value;
  const email = document.getElementById("reg-email").value;
  const password = document.getElementById("reg-password").value;
  const role = document.getElementById("reg-role").value;

  if (!name || !email || !password || !role) {
    alert("Please fill all fields");
    return;
  }

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Save user data in Firestore
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      name: name,
      email: email,
      role: role,
      createdAt: new Date().toISOString()
    });

    alert("Registered successfully! Please login.");
    // Clear form
    document.getElementById("reg-name").value = "";
    document.getElementById("reg-email").value = "";
    document.getElementById("reg-password").value = "";
  } catch (error) {
    alert("Registration error: " + error.message);
  }
});

// Login
document.getElementById("login-btn").addEventListener("click", async () => {
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  if (!email || !password) {
    alert("Please enter email and password");
    return;
  }

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Get user role from Firestore
    const userDoc = await getDoc(doc(db, "users", user.uid));
    
    if (!userDoc.exists()) {
      alert("User profile not found. Please register again.");
      await signOut(auth);
      return;
    }

    const userData = userDoc.data();
    const role = userData.role;

    // Redirect based on role
    if (role === "admin") window.location.href = "dashboard/admin.html";
    else if (role === "student") window.location.href = "dashboard/student.html";
    else if (role === "trainer") window.location.href = "dashboard/trainer.html";
    else if (role === "employer") window.location.href = "dashboard/employer.html";
    else {
      alert("Invalid role: " + role);
      await signOut(auth);
    }

  } catch (error) {
    alert("Login error: " + error.message);
  }
});

// Check if user is already logged in
onAuthStateChanged(auth, async (user) => {
  if (user) {
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (userDoc.exists()) {
      const role = userDoc.data().role;
      if (role === "admin") window.location.href = "dashboard/admin.html";
      else if (role === "student") window.location.href = "dashboard/student.html";
      else if (role === "trainer") window.location.href = "dashboard/trainer.html";
      else if (role === "employer") window.location.href = "dashboard/employer.html";
    }
  }
});