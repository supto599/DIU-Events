import { db } from "../lib/firebase";
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  query, 
  where, 
  updateDoc, 
  arrayUnion, 
  arrayRemove, 
  deleteDoc, 
  addDoc, 
  orderBy, 
  limit, 
} from "firebase/firestore";

const usersRef = collection(db, "users");
const eventsRef = collection(db, "events");

// === USER/CLUB METHODS ===

async function getUser(userId) {
  const userDoc = doc(db, "users", userId);
  const snap = await getDoc(userDoc);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function getCurrentUser(authUser) {
  if (!authUser) return null;
  return getUser(authUser.uid);
}

async function updateUser(userId, data) {
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, data);
}

async function addUserArrayField(userId, field, value) {
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, { [field]: arrayUnion(value) });
}

async function removeUserArrayField(userId, field, value) {
  const userRef = doc(db, "users", userId);
  await updateDoc(userRef, { [field]: arrayRemove(value) });
}

// === EVENT METHODS ===

async function getEvents() {
  const q = query(eventsRef, where("approved", "==", true));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getEventsByClub(clubId) {
  const q = query(eventsRef, where("clubId", "==", clubId));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getEvent(eventId) {
  const eventDoc = doc(db, "events", eventId);
  const snap = await getDoc(eventDoc);
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

async function createEvent(data) {
  const docRef = await addDoc(eventsRef, data);
  return { id: docRef.id, ...data };
}

async function updateEvent(eventId, data) {
  await updateDoc(doc(db, "events", eventId), data);
}

async function deleteEvent(eventId) {
  await deleteDoc(doc(db, "events", eventId));
}

async function getTopEvents(limitCount = 5) {
  const q = query(
    eventsRef,
    where("approved", "==", true),
    orderBy("reactCount", "desc"),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getUpcomingEvents() {
  const now = new Date();
  const q = query(
    eventsRef,
    where("approved", "==", true),
    where("startingTime", ">=", now),
    orderBy("startingTime")
  );
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

// === CLUB METHODS ===

async function getClubs() {
  const q = query(usersRef, where("role", "==", "club"));
  const snap = await getDocs(q);
  return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

async function getClub(clubId) {
  const clubDoc = doc(db, "users", clubId);
  const snap = await getDoc(clubDoc);
  return snap.exists() && snap.data().role === "club" 
    ? { id: snap.id, ...snap.data() } 
    : null;
}

async function addClub(data) {
  const docRef = await addDoc(usersRef, { ...data, role: "club", createdAt: new Date() });
  return { id: docRef.id, ...data, role: "club" };
}

// === STATISTICS ===

async function getStats() {
  try {
    const [eventsSnap, clubsSnap, studentsSnap] = await Promise.all([
      getDocs(eventsRef),
      getDocs(query(usersRef, where("role", "==", "club"))),
      getDocs(query(usersRef, where("role", "==", "student")))
    ]);
    
    return {
      totalEvents: eventsSnap.size,
      totalClubs: clubsSnap.size,
      totalStudents: studentsSnap.size
    };
  } catch (error) {
    console.error("Error fetching stats:", error);
    return null;
  }
}

export {
  getUser,
  getCurrentUser,
  updateUser,
  addUserArrayField,
  removeUserArrayField,
  getEvents,
  getEventsByClub,
  getEvent,
  createEvent,
  updateEvent,
  deleteEvent,
  getTopEvents,
  getUpcomingEvents,
  getClubs,
  getClub,
  addClub,
  getStats,
  usersRef,
  eventsRef,
};