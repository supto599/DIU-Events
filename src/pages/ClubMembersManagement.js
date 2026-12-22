import React, { useEffect, useState } from "react";
import { FaCheck, FaTimes, FaTrash, FaSearch } from "react-icons/fa";
import { FiX } from "react-icons/fi";
import { useSearchParams } from "react-router-dom";
import ClubNavBar from "../components/organisms/ClubNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import {
  doc,
  getDoc,
  updateDoc,
  arrayRemove,
  arrayUnion,
} from "firebase/firestore";

export default function ClubMembersManagement() {
  const { user } = useAuth();
  const addToast = useToast();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "pending" ? "pending" : "members"
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [members, setMembers] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const clubUid = user?.uid;

  useEffect(() => {
    const fetchMembers = async () => {
      try {
        setLoading(true);
        const clubSnap = await getDoc(doc(db, "users", clubUid));

        if (!clubSnap.exists()) {
          setLoading(false);
          return;
        }

        const clubData = clubSnap.data();
        const memberIds = clubData.members || [];
        const pendingIds = clubData.memberRequests || [];

        const [membersSnaps, pendingSnaps] = await Promise.all([
          Promise.all(memberIds.map((uid) => getDoc(doc(db, "users", uid)))),
          Promise.all(pendingIds.map((uid) => getDoc(doc(db, "users", uid)))),
        ]);

        setMembers(
          membersSnaps
            .filter((snap) => snap.exists())
            .map((snap) => ({ uid: snap.id, ...snap.data() }))
        );
        setPendingRequests(
          pendingSnaps
            .filter((snap) => snap.exists())
            .map((snap) => ({ uid: snap.id, ...snap.data() }))
        );
      } catch (error) {
        console.error("Error fetching members:", error);
        addToast("Failed to load club members.", "error");
      } finally {
        setLoading(false);
      }
    };

    if (clubUid) {
      fetchMembers();
    } else {
      setLoading(false);
    }
  }, [clubUid, addToast]);

  const handleRemove = async (memberUid) => {
    if (!window.confirm("Are you sure you want to remove this member?")) return;

    try {
      await updateDoc(doc(db, "users", memberUid), {
        selectedClubs: arrayRemove(clubUid),
      });
      await updateDoc(doc(db, "users", clubUid), {
        members: arrayRemove(memberUid),
      });

      setMembers((prev) => prev.filter((m) => m.uid !== memberUid));
      addToast("Member removed.", "info");
    } catch (error) {
      console.error("Error removing member:", error);
      addToast("Failed to remove member.", "error");
    }
  };

  const handleApprove = async (pendingUid) => {
    try {
      const clubRef = doc(db, "users", clubUid);
      const studentRef = doc(db, "users", pendingUid);

      await updateDoc(clubRef, {
        memberRequests: arrayRemove(pendingUid),
        members: arrayUnion(pendingUid),
      });

      await updateDoc(studentRef, {
        selectedClubs: arrayUnion(clubUid),
      });

      const studentSnap = await getDoc(studentRef);
      const studentData = studentSnap.data() || {};

      setPendingRequests((prev) => prev.filter((p) => p.uid !== pendingUid));
      setMembers((prev) => [...prev, { uid: pendingUid, ...studentData }]);
      addToast("Membership request approved!", "success");
    } catch (error) {
      console.error("Error approving member:", error);
      addToast("Failed to approve member.", "error");
    }
  };

  const handleReject = async (pendingUid) => {
    try {
      await updateDoc(doc(db, "users", clubUid), {
        memberRequests: arrayRemove(pendingUid),
      });
      await updateDoc(doc(db, "users", pendingUid), {
        selectedClubs: arrayRemove(clubUid),
      });

      setPendingRequests((prev) => prev.filter((p) => p.uid !== pendingUid));
      addToast("Membership request declined.", "info");
    } catch (error) {
      console.error("Error rejecting member:", error);
      addToast("Failed to decline request.", "error");
    }
  };

  const filteredUsers = (
    activeTab === "members" ? members : pendingRequests
  ).filter((memberUser) => {
    const term = searchTerm.toLowerCase();
    const displayName = (memberUser.fullName || memberUser.name || "").toLowerCase();
    const email = (memberUser.email || "").toLowerCase();
    return displayName.includes(term) || email.includes(term);
  });

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <ClubNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Roster &amp; Applications
          </p>
          <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
            Members Management
          </h1>

          <div className="mt-6 flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by name or email..."
                className="w-full pl-11 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label="Clear search"
                >
                  <FiX className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
              <button
                type="button"
                onClick={() => setActiveTab("members")}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === "members"
                    ? "bg-white dark:bg-[#131C2E] text-diu-navy dark:text-emerald-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Members ({members.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("pending")}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  activeTab === "pending"
                    ? "bg-white dark:bg-[#131C2E] text-diu-navy dark:text-emerald-300 shadow-sm"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                Pending ({pendingRequests.length})
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" className="h-44" />
            <Skeleton variant="card" className="h-44" />
            <Skeleton variant="card" className="h-44" />
          </div>
        ) : filteredUsers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredUsers.map((member) => {
              const name = member.fullName || member.name || "Unnamed Student";
              const initial = name.trim().charAt(0).toUpperCase();
              return (
                <div
                  key={member.uid}
                  className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 p-6 rounded-xl shadow-sm hover:shadow-md transition flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    {member.photoURL ? (
                      <img
                        src={member.photoURL}
                        alt={name}
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-diu-navy text-white font-serif font-bold text-lg flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h2 className="font-serif text-lg font-bold text-diu-navy dark:text-white truncate">
                        {name}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {member.email || ""}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {member.studentId && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold tabular-nums">
                            {member.studentId}
                          </span>
                        )}
                        {member.department && (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 text-[11px] font-semibold">
                            {member.department}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    {activeTab === "pending" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleApprove(member.uid)}
                          className="flex-1 bg-diu-emerald hover:bg-diu-emerald-dark text-white px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <FaCheck className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReject(member.uid)}
                          className="flex-1 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <FaTimes className="w-3.5 h-3.5" /> Reject
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemove(member.uid)}
                        className="w-full bg-slate-100 hover:bg-red-600 text-slate-700 hover:text-white dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-red-700 px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
                      >
                        <FaTrash className="w-3.5 h-3.5" /> Remove Member
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            {activeTab === "members"
              ? "No approved members match your search."
              : "No pending membership requests."}
          </div>
        )}
      </main>
    </div>
  );
}
