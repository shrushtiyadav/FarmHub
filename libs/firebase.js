// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD9rBmhzCp-qvmIc9SpotcLRprYciatEnI",
  authDomain: "capstone-66a24.firebaseapp.com",
  databaseURL: "https://capstone-66a24-default-rtdb.firebaseio.com",
  projectId: "capstone-66a24",
  storageBucket: "capstone-66a24.firebasestorage.app",
  messagingSenderId: "925826339897",
  appId: "1:925826339897:web:ff74371b9c0b18bceae9e8",
  measurementId: "G-X3XMQL2ZJE"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
// const analytics = getAnalytics(app);

export const database = getDatabase(app);