// Connects the Meal_cage site to Firebase (Firestore for the menu and photos, Auth for the admin login).
import { firebaseConfig } from './firebase-config.js';

// Keep this list the same as isAdmin() in firestore.rules (lower case).
// It only decides what the admin page shows; the rules are what actually protect the menu.
export const ADMIN_EMAILS = ['prozalchatterjee34@gmail.com'];

const BASE = 'https://www.gstatic.com/firebasejs/10.12.2/';
const configured = !!(firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith('PASTE'));
const api = { configured };

if (configured) {
  try {
    const [appMod, fsMod, authMod] = await Promise.all([
      import(BASE + 'firebase-app.js'),
      import(BASE + 'firebase-firestore.js'),
      import(BASE + 'firebase-auth.js'),
    ]);
    const app = appMod.initializeApp(firebaseConfig);
    const db = fsMod.getFirestore(app);
    const auth = authMod.getAuth(app);
    const { doc, getDoc, setDoc, addDoc, collection, serverTimestamp } = fsMod;

    api.loadMenu = async () => {
      const snap = await getDoc(doc(db, 'site', 'menu'));
      return snap.exists() ? JSON.parse(snap.data().json) : null;
    };
    api.saveMenu = menu => setDoc(doc(db, 'site', 'menu'), {
      json: JSON.stringify(menu), updatedAt: serverTimestamp(), updatedBy: auth.currentUser ? auth.currentUser.email : '',
    });
    api.getImg = async id => {
      const snap = await getDoc(doc(db, 'images', id));
      return snap.exists() ? snap.data().data : '';
    };
    api.putImg = async dataUrl => (await addDoc(collection(db, 'images'), { data: dataUrl, at: serverTimestamp() })).id;
    api.signIn = (email, password) => authMod.signInWithEmailAndPassword(auth, email, password);
    api.signInGoogle = () => authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider()).catch(err => {
      if (err && /popup-blocked|operation-not-supported/.test(err.code || '')) return authMod.signInWithRedirect(auth, new authMod.GoogleAuthProvider());
      throw err;
    });
    api.signOut = () => authMod.signOut(auth);
    api.resetPassword = email => authMod.sendPasswordResetEmail(auth, email);
    api.onUser = cb => authMod.onAuthStateChanged(auth, cb);
    api.isAdmin = u => !!(u && u.email && u.emailVerified && ADMIN_EMAILS.includes(u.email.toLowerCase()));
    api.sendVerify = () => authMod.sendEmailVerification(auth.currentUser);
    // After the owner taps the link in the verification email, refresh the account and its token.
    api.refreshUser = async () => { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); return auth.currentUser; };
  } catch (e) {
    console.error('Firebase failed to load', e);
    api.configured = true;
    api.loadMenu = () => Promise.reject(e);
    api.onUser = cb => cb(null);
  }
}

window.MC_FB = api;
window.dispatchEvent(new Event('mcfb'));
