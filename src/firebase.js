import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const defaultConfig = {
  apiKey: 'AIzaSyDpBpUVaq6bYpyUAYcTKag_nsZjRxri5ko',
  authDomain: 'content-creator-24sk16.firebaseapp.com',
  projectId: 'content-creator-24sk16',
  storageBucket: 'content-creator-24sk16.firebasestorage.app',
  messagingSenderId: '344327574843',
  appId: '1:344327574843:web:aa62ec8b708ac29f8e531e',
};
const environmentConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const hasEnvironmentConfig = Object.values(environmentConfig).some(Boolean);
const config = hasEnvironmentConfig ? environmentConfig : defaultConfig;
export const firebaseConfigured = Object.values(config).every(Boolean);
const app = firebaseConfigured ? initializeApp(config) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
