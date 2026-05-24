// Firebase Initialization - Non-module version
// This initializes Firebase globally so it can be used in regular scripts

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

// Initialize Firebase (using global firebase object from CDN)
if (typeof firebase !== 'undefined') {
  firebase.initializeApp(firebaseConfig);
  console.log('✅ Firebase initialized');
} else {
  console.error('❌ Firebase SDK not loaded');
}
