// Import the functions you need from the SDKs you need
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
// Replace with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDqPAxBr5j21jAx4pzchYUzOPBcuz5Dg38",
  authDomain: "sportify-ee13f.firebaseapp.com",
  projectId: "sportify-ee13f",
  storageBucket: "sportify-ee13f.firebasestorage.app",
  messagingSenderId: "1095521798445",
  appId: "1:1095521798445:web:4a860102ba0c4251dcaba4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

export default app;