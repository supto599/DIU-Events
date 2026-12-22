import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaUsers, FaPlus, FaCheck, FaClock } from "react-icons/fa";
import { FiArrowRight } from "react-icons/fi";
import { db, auth } from "../../lib/firebase";
import { useToast } from "../../hooks/useToast";
import Skeleton from "../atoms/Skeleton";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  updateDoc,
  arrayUnion,
} from "firebase/firestore";

export default function ClubsPreview() {
  const [clubs, setClubs] = useState([]);
  const [studentData, setStudentData] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const addToast = useToast();

  useEffect(() => {
    const fetchData = async () => {
      if (!auth.currentUser) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const studentUid = auth.currentUser.uid;

        const studentRef = doc(db, "users", studentUid);
        const studentSnap = await getDoc(studentRef);
        if (studentSnap.exists()) {
          setStudentData(studentSnap.data());
        }

        const clubsQuery = query(
          collection(db, "users"),
          where("role", "==", "club")
        );
        const clubsSnapshot = await getDocs(clubsQuery);
        const clubsData = clubsSnapshot.docs.map((d) => ({
          uid: d.id,
          ...d.data(),
        }));
        setClubs(clubsData);
      } catch (error) {
        console.error("Error fetching clubs or student:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleJoin = async (clubUid, clubName) => {
    if (!studentData || !auth.currentUser) return;

    try {
      const studentUid = auth.currentUser.uid;

      await updateDoc(doc(db, "users", studentUid), {
        selectedClubs: arrayUnion(clubUid),
      });

      await updateDoc(doc(db, "users", clubUid), {
        memberRequests: arrayUnion(studentUid),
      });

      setStudentData((prev) => ({
        ...prev,
        selectedClubs: [...(prev.selectedClubs || []), clubUid],
      }));
      setClubs((prev) =>
        prev.map((club) =>
          club.uid === clubUid
            ? {
                ...club,
                memberRequests: [...(club.memberRequests || []), studentUid],
              }
            : club
        )
      );
      addToast(`Join request sent to ${clubName || "club"}!`, "success");
    } catch (error) {
      console.error("Error joining club:", error);
      addToast("Could not send join request. Please try again.", "error");
    }
  };

  const getClubStatus = (club) => {
    if (!studentData || !auth.currentUser) return "join";

    const studentUid = auth.currentUser.uid;
    if (club.members?.includes(studentUid)) return "joined";
    if (club.memberRequests?.includes(studentUid)) return "pending";
    return "join";
  };

  if (loading) {
    return (
      <section className="bg-slate-100/70 dark:bg-[#0F172A]/60 py-12 border-y border-slate-200/80 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Skeleton variant="line" className="w-56 h-7 mb-6" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="clubs-preview"
      className="bg-slate-100/70 dark:bg-[#0F172A]/60 py-12 border-y border-slate-200/80 dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
              Student Organizations
            </p>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white">
              Campus Clubs &amp; Societies
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate("/student-explore")}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-diu-navy dark:text-emerald-400 hover:underline self-start sm:self-auto"
          >
            Explore all clubs <FiArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {clubs.length === 0 && (
            <div className="col-span-full bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 dark:text-slate-400">
              No campus clubs available yet.
            </div>
          )}

          {clubs.map((club) => {
            const status = getClubStatus(club);

            return (
              <div
                key={club.uid}
                className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:shadow-md hover:border-diu-navy/30 dark:hover:border-diu-emerald/40 p-6 transition-all duration-200 flex flex-col"
              >
                <div
                  onClick={() => navigate(`/club/${club.uid}`)}
                  className="flex items-start gap-4 mb-4 cursor-pointer group"
                >
                  <div className="w-14 h-14 rounded-xl bg-diu-navy/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                    {club.logoUrl ? (
                      <img
                        src={club.logoUrl}
                        alt={club.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-serif text-xl font-bold text-diu-navy dark:text-emerald-400">
                        {(club.name || "C").charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white group-hover:text-diu-emerald dark:group-hover:text-emerald-400 transition-colors truncate">
                      {club.name}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1 tabular-nums">
                      <FaUsers className="text-diu-emerald" />
                      {club.members?.length || 0} Members
                    </p>
                  </div>
                </div>

                <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 line-clamp-3 flex-1">
                  {club.description || "Academic and co-curricular student society at DIU."}
                </p>

                {status === "joined" ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center justify-center gap-2 cursor-default"
                  >
                    <FaCheck className="w-3.5 h-3.5" /> Joined Member
                  </button>
                ) : status === "pending" ? (
                  <button
                    type="button"
                    disabled
                    className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 inline-flex items-center justify-center gap-2 cursor-default"
                  >
                    <FaClock className="w-3.5 h-3.5" /> Request Pending
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleJoin(club.uid, club.name)}
                    className="w-full py-2.5 px-4 rounded-lg font-semibold text-sm bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white inline-flex items-center justify-center gap-2 transition"
                  >
                    <FaPlus className="w-3 h-3" /> Join Club
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
