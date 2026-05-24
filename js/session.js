import { auth, db } from './firebase.js';
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

onAuthStateChanged(auth, async (user) => {

  if (!user) return;

  const docSnap = await getDoc(doc(db, "users", user.uid));
  const role = docSnap.data().role;

  // If already logged in → skip login page
  if (window.location.pathname.includes("index.html")) {

    if (role === "admin") window.location.href = "pages/admin.html";
    if (role === "trainer") window.location.href = "pages/trainer.html";
    if (role === "student") window.location.href = "pages/student.html";
  }
});