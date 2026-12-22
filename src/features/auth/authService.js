import { db, auth } from "../../lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  doc,
  setDoc,
  updateDoc,
} from "firebase/firestore";

export const signUp = async (userData, password) => {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, userData.email, password);
    await setDoc(doc(db, "users", userCredential.user.uid), {
      ...userData,
      uid: userCredential.user.uid,
      role: userData.role || "student",
      createdAt: new Date(),
    });
    return { user: userCredential.user, success: true };
  } catch (error) {
    return { error: error.message, success: false };
  }
};

export const signIn = async (email, password) => {
  try {
    await signInWithEmailAndPassword(auth, email, password);
    return { success: true };
  } catch (error) {
    return { error: error.message, success: false };
  }
};

export const signOutUser = async () => {
  await signOut(auth);
};

export const getCurrentUser = () => {
  const user = auth.currentUser;
  if (!user) return null;
  return { id: user.uid, ...user };
};

export const updateProfile = async (userId, profileData) => {
  try {
    await updateDoc(doc(db, "users", userId), profileData);
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
};
