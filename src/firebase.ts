import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  projectId: 'limbigames-panel-54',
  appId: '1:133889003004:web:8b837bd85ddeb9154c3679',
  storageBucket: 'limbigames-panel-54.firebasestorage.app',
  apiKey: 'AIzaSyAHwPEkjrvwwf_4V6FAwu3eCfpV-A_c25g',
  authDomain: 'limbigames-panel-54.firebaseapp.com',
  messagingSenderId: '133889003004',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const ADMIN_EMAIL = 'admin@limbigames.internal';
export const ADMIN_UID = 'fRALX6vrrpcr3jEHrWHVdPJtjzB3';
