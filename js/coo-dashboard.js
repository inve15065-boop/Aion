import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { doc, getDoc, getDocs, collection, query, where } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { initSettings } from "./settings.js";

let currentUser = null;

onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "../index.html";
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "coo") {
    alert("Access denied. COO only.");
    await signOut(auth);
    window.location.href = "../index.html";
    return;
  }

  currentUser = user;
  document.getElementById("coo-name").textContent = userDoc.data().name;

  loadOverview();
  setupNav();
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await signOut(auth);
  window.location.href = "../index.html";
});

function setupNav() {
  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      document.querySelectorAll(".nav-link").forEach(l => l.classList.remove("active"));
      link.classList.add("active");
      document.querySelectorAll(".content-section").forEach(s => s.classList.remove("active"));
      const sectionId = link.getAttribute("data-section");
      document.getElementById(sectionId).classList.add("active");

      if (sectionId === "overview") loadOverview();
      else if (sectionId === "users") loadUsers();
      else if (sectionId === "settings") initSettings(currentUser, "coo");
    });
  });
}

async function loadOverview() {
  try {
    const usersSnap = await getDocs(collection(db, "users"));
    const coursesSnap = await getDocs(collection(db, "courses"));
    const studentsSnap = await getDocs(query(collection(db, "users"), where("role", "==", "student")));

    document.getElementById("total-users").textContent = usersSnap.size;
    document.getElementById("active-students").textContent = studentsSnap.size;
    document.getElementById("total-courses").textContent = coursesSnap.size;
  } catch (err) {
    console.error("Error loading COO overview:", err);
  }
}

async function loadUsers() {
  try {
    const usersSnap = await getDocs(collection(db, "users"));
    const tbody = document.getElementById("users-table");
    if (!tbody) return;

    const counts = { student: 0, trainer: 0, employer: 0, admin: 0, coo: 0 };
    let rows = "";

    usersSnap.forEach(d => {
      const u = d.data();
      if (counts[u.role] !== undefined) counts[u.role]++;
      const joined = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "—";
      rows += `<tr>
        <td>${u.name || "—"}</td>
        <td>${u.role || "—"}</td>
        <td>${u.email || "—"}</td>
        <td>${joined}</td>
        <td><span class="badge badge-success">Active</span></td>
      </tr>`;
    });

    tbody.innerHTML = rows || `<tr><td colspan="5" style="text-align:center;color:#999;">No users found</td></tr>`;

    const ids = { student: "user-students", trainer: "user-trainers", employer: "user-employers", admin: "user-admins" };
    Object.entries(ids).forEach(([role, id]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = counts[role];
    });
  } catch (err) {
    console.error("Error loading COO users:", err);
  }
}
