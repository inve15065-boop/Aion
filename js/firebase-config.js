// Import Firebase
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.2.0/firebase-storage.js";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyA9vfRP_mpdDpoVMtM5u8exex3iuD8V6C8",
  authDomain: "aionskill.firebaseapp.com",
  projectId: "aionskill",
  storageBucket: "aionskill.firebasestorage.app",
  messagingSenderId: "712563695819",
  appId: "1:712563695819:web:132c377c67808d0dd83b4e",
  measurementId: "G-LMF8X4WXY1"
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);