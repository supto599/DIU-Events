import React, { useEffect, useState } from "react";
import {
  FaCalendarAlt,
  FaUsers,
  FaCheckCircle,
  FaPlus,
  FaUserPlus,
} from "react-icons/fa";
import { FiArrowRight, FiUser } from "react-icons/fi";
import { useNavigate } from "react-router-dom";
import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  getDocs,
} from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import ClubNavBar from "../components/organisms/ClubNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { isEventApproved, toDateSafe } from "../utils";

const ClubDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [clubName, setClubName] = useState("");
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);
  const [approvedEventsCount, setApprovedEventsCount] = useState(0);
  const [registeredMembersCount, setRegisteredMembersCount] = useState(0);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let unsubscribeClub;

    const fetchData = async () => {
      try {
        if (!user?.uid) {
          setLoading(false);
          return;
        }

        unsubscribeClub = onSnapshot(
          doc(db, "users", user.uid),
          (clubSnap) => {
            if (clubSnap.exists()) {
              const clubData = clubSnap.data();
              setClubName(clubData.name || "");
              setRegisteredMembersCount(clubData.members?.length || 0);
              setPendingRequestsCount(clubData.memberRequests?.length || 0);
            } else {
              setClubName("");
              setRegisteredMembersCount(0);
              setPendingRequestsCount(0);
            }
          },
          (error) => {
            console.error("Error listening to club data:", error);
          }
        );

        const eventsQuery = query(
          collection(db, "events"),
          where("clubId", "==", user.uid)
        );
        const eventsSnapshot = await getDocs(eventsQuery);

        let upcoming = 0;
        let approved = 0;
        const today = new Date();

        eventsSnapshot.forEach((docSnap) => {
          const event = docSnap.data();
          const eventDate =
            toDateSafe(event.startingTime) || toDateSafe(event.date);

          if (eventDate && eventDate >= today) upcoming += 1;
          if (isEventApproved(event)) approved += 1;
        });

        setUpcomingEventsCount(upcoming);
        setApprovedEventsCount(approved);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();

    return () => unsubscribeClub?.();
  }, [user]);

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <ClubNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Daffodil International University · Club Workspace
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-diu-navy dark:text-white mt-1">
            {clubName ? `${clubName} Dashboard` : "Club Dashboard"}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
            Manage your campus society&apos;s upcoming events, member requests, and public club profile.
          </p>
        </section>

        {/* Stats Section */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <Skeleton variant="card" className="h-36" />
            <Skeleton variant="card" className="h-36" />
            <Skeleton variant="card" className="h-36" />
            <Skeleton variant="card" className="h-36" />
          </div>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Upcoming Events
                </p>
                <p className="text-3xl font-bold text-diu-navy dark:text-white mt-2 tabular-nums">
                  {upcomingEventsCount}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-diu-navy/10 dark:bg-slate-800 flex items-center justify-center text-diu-navy dark:text-emerald-400 text-xl">
                <FaCalendarAlt />
              </div>
            </div>

            <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Registered Members
                </p>
                <p className="text-3xl font-bold text-diu-emerald dark:text-emerald-400 mt-2 tabular-nums">
                  {registeredMembersCount}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-diu-emerald dark:text-emerald-400 text-xl">
                <FaUsers />
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/club-members-management?tab=pending")}
              className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center justify-between text-left hover:border-diu-emerald transition"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pending Requests
                </p>
                <p className="text-3xl font-bold text-diu-navy dark:text-white mt-2 tabular-nums">
                  {pendingRequestsCount}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-diu-emerald dark:text-emerald-400 text-xl">
                <FaUserPlus />
              </div>
            </button>

            <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Approved Events
                </p>
                <p className="text-3xl font-bold text-diu-gold mt-2 tabular-nums">
                  {approvedEventsCount}
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-diu-gold text-xl">
                <FaCheckCircle />
              </div>
            </div>
          </section>
        )}

        {/* Quick Actions */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
          <h2 className="font-serif text-xl sm:text-2xl font-bold text-diu-navy dark:text-white mb-5">
            Quick Actions
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => navigate("/club-events-management")}
              className="flex items-center justify-between p-4 rounded-xl bg-diu-navy hover:bg-diu-navy-dark text-white font-semibold transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <FaPlus /> Manage &amp; Add Events
              </span>
              <FiArrowRight />
            </button>

            <button
              type="button"
              onClick={() => navigate("/club-members-management")}
              className="flex items-center justify-between p-4 rounded-xl bg-diu-emerald hover:bg-diu-emerald-dark text-white font-semibold transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <FaUsers /> Manage Members
              </span>
              <FiArrowRight />
            </button>

            <button
              type="button"
              onClick={() => navigate("/club-profile")}
              className="flex items-center justify-between p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-diu-navy dark:text-white font-semibold transition"
            >
              <span className="inline-flex items-center gap-2.5">
                <FiUser /> Club Profile
              </span>
              <FiArrowRight />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default ClubDashboard;
