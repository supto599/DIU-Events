import React, { useEffect, useState } from "react";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  arrayUnion,
} from "firebase/firestore";
import { db, auth } from "../../lib/firebase";
import { useToast } from "../../hooks/useToast";

export default function FeaturedClubs() {
  const [clubs, setClubs] = useState([]);
  const addToast = useToast();

  useEffect(() => {
    const fetchClubs = async () => {
      try {
        const usersRef = collection(db, "users");
        const q = query(usersRef, where("role", "==", "club"));
        const snapshot = await getDocs(q);
        const clubsData = snapshot.docs.map((docSnap) => ({
          id: docSnap.id,
          ...docSnap.data(),
        }));
        setClubs(clubsData);
      } catch (error) {
        console.error("Error fetching clubs:", error);
      }
    };
    fetchClubs();
  }, []);

  const getStatus = (club) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return "join";
    if (club.members?.includes(uid)) return "joined";
    if (club.memberRequests?.includes(uid)) return "pending";
    return "join";
  };

  const handleJoin = async (clubId) => {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      addToast("Please log in to join a club.", "info");
      return;
    }

    try {
      await updateDoc(doc(db, "users", uid), {
        selectedClubs: arrayUnion(clubId),
      });
      await updateDoc(doc(db, "users", clubId), {
        memberRequests: arrayUnion(uid),
      });
      setClubs((prev) =>
        prev.map((c) =>
          c.id === clubId
            ? { ...c, memberRequests: [...(c.memberRequests || []), uid] }
            : c
        )
      );
      addToast("Join request sent!", "success");
    } catch (error) {
      console.error("Error joining club:", error);
      addToast("Failed to send join request.", "error");
    }
  };

  return (
    <div id="featured-clubs" className="px-4 sm:px-6 md:px-10 lg:px-20 py-6">
      <h3 className="text-2xl sm:text-3xl font-bold text-gray-800 dark:text-white mb-4">
        Featured Clubs
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
        {clubs.map((club) => {
          const status = getStatus(club);
          return (
            <div
              key={club.id}
              className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-md flex flex-col items-center text-center hover:scale-105 transition-transform duration-300"
            >
              {club.logoUrl ? (
                <img
                  src={club.logoUrl}
                  alt={club.name}
                  className="w-24 h-24 rounded-full mb-3 object-cover"
                />
              ) : (
                <div className="w-24 h-24 rounded-full mb-3 bg-indigo-100 dark:bg-indigo-900 flex items-center justify-center text-2xl font-bold text-indigo-600 dark:text-indigo-300">
                  {(club.name || "C").charAt(0).toUpperCase()}
                </div>
              )}
              <h4 className="text-lg font-semibold text-gray-900 dark:text-white">
                {club.name}
              </h4>
              <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
                {club.description
                  ? `${club.description.slice(0, 60)}${club.description.length > 60 ? "..." : ""}`
                  : "No description available."}
              </p>
              {status === "joined" ? (
                <button
                  disabled
                  className="mt-3 px-4 py-2 bg-green-500 text-white rounded-full cursor-default"
                >
                  Joined
                </button>
              ) : status === "pending" ? (
                <button
                  disabled
                  className="mt-3 px-4 py-2 bg-yellow-500 text-white rounded-full cursor-default"
                >
                  Pending
                </button>
              ) : (
                <button
                  onClick={() => handleJoin(club.id)}
                  className="mt-3 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white rounded-full transition"
                >
                  Join
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
