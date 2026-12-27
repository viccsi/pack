// ==========================================
// CONNEXION FIREBASE
// ==========================================

const firebaseConfig = {
  apiKey: "AIzaSyDkBjbMuD-yT7yUl4i5Hs9pb0iYxD3fz4A",
  authDomain: "pack-aba2f.firebaseapp.com",
  projectId: "pack-aba2f",
  storageBucket: "pack-aba2f.firebasestorage.app",
  messagingSenderId: "647377058412",
  appId: "1:647377058412:web:f566d2d5b690ef8da93649"
};

// Initialisation de Firebase
firebase.initializeApp(firebaseConfig);

// Accès aux services
window.PDP_FIREBASE = {
  auth: firebase.auth(),
  firestore: firebase.firestore()
};
