import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { initializeFirestore, persistentLocalCache } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyBrtikUDiV9Xah82D_T78aTuCzAyu3VKrA",
  authDomain: "coordinacion-academica-d5ffe.firebaseapp.com",
  projectId: "coordinacion-academica-d5ffe",
  storageBucket: "coordinacion-academica-d5ffe.firebasestorage.app",
  messagingSenderId: "750771108115",
  appId: "1:750771108115:web:8d8b198ba95dbedbf802e6"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, { localCache: persistentLocalCache() });
