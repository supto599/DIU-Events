import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "../lib/firebase";

export async function registerForEvent(eventId, user) {
  if (!user?.uid) {
    throw new Error("A signed-in student is required to register for an event.");
  }

  const studentRef = doc(db, "users", user.uid);
  const studentSnap = await getDoc(studentRef);
  if (!studentSnap.exists()) {
    throw new Error("Student profile not found.");
  }

  const student = studentSnap.data();
  const eventRef = doc(db, "events", eventId);
  const registrationRef = doc(
    db,
    "events",
    eventId,
    "registrations",
    user.uid
  );
  const batch = writeBatch(db);

  batch.update(eventRef, { interestedUsers: arrayUnion(user.uid) });
  batch.update(studentRef, { registeredEvents: arrayUnion(eventId) });
  batch.set(registrationRef, {
    studentUid: user.uid,
    fullName: student.fullName || "",
    studentId: student.studentId || "",
    department: student.department || "",
    photoURL: student.photoURL || "",
    registeredAt: serverTimestamp(),
    status: "pending",
  });

  await batch.commit();
}

export async function unregisterFromEvent(eventId, user) {
  if (!user?.uid) {
    throw new Error("A signed-in student is required to unregister from an event.");
  }

  const studentRef = doc(db, "users", user.uid);
  const eventRef = doc(db, "events", eventId);
  const registrationRef = doc(
    db,
    "events",
    eventId,
    "registrations",
    user.uid
  );
  const registrationSnap = await getDoc(registrationRef);
  if (registrationSnap.exists() && registrationSnap.data().status === "rejected") {
    throw new Error("This event registration request was rejected.");
  }
  const batch = writeBatch(db);

  batch.update(eventRef, { interestedUsers: arrayRemove(user.uid) });
  batch.update(studentRef, { registeredEvents: arrayRemove(eventId) });
  if (registrationSnap.exists()) {
    batch.delete(registrationRef);
  }

  await batch.commit();
}
