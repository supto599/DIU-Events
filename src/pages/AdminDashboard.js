import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiArrowRight,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiUsers,
  FiShield,
} from "react-icons/fi";
import AdminNavBar from "../components/organisms/AdminNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { formatDate, isEventApproved, toDateSafe } from "../utils";

const AdminDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [totalEvents, setTotalEvents] = useState(0);
  const [pendingEvents, setPendingEvents] = useState(0);
  const [totalClubs, setTotalClubs] = useState(0);
  const [registeredUsers, setRegisteredUsers] = useState(0);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return undefined;
    }

    const unsubscribeEvents = onSnapshot(collection(db, "events"), (snapshot) => {
      const events = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      const approvedEvents = events.filter(isEventApproved);
      setTotalEvents(events.length);
      setPendingEvents(events.length - approvedEvents.length);
      const now = new Date();
      const upcoming = approvedEvents
        .filter((event) => {
          const start = toDateSafe(event.startingTime);
          return start && start > now;
        })
        .sort(
          (a, b) =>
            toDateSafe(a.startingTime).getTime() -
            toDateSafe(b.startingTime).getTime()
        );

      setUpcomingEvents(upcoming);
      setLoading(false);
    });

    const clubsQuery = query(
      collection(db, "users"),
      where("role", "==", "club")
    );
    const unsubscribeClubs = onSnapshot(clubsQuery, (snapshot) =>
      setTotalClubs(snapshot.size)
    );

    const usersQuery = query(
      collection(db, "users"),
      where("role", "==", "student")
    );
    const unsubscribeUsers = onSnapshot(usersQuery, (snapshot) =>
      setRegisteredUsers(snapshot.size)
    );

    return () => {
      unsubscribeEvents();
      unsubscribeClubs();
      unsubscribeUsers();
    };
  }, [user]);

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-gold">
            Daffodil International University · Administration
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-diu-navy dark:text-white mt-1">
            Admin Control Center
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-2">
            Monitor university events, approve club submissions, and oversee student and club accounts.
          </p>
        </section>

        {/* Summary KPI Cards */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div
              onClick={() => navigate("/admin-approved-events")}
              className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:border-diu-emerald/50 transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Events
                </p>
                <p className="text-3xl font-bold text-diu-navy dark:text-white mt-2 tabular-nums">
                  {totalEvents}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-diu-navy/10 dark:bg-slate-800 flex items-center justify-center text-diu-navy dark:text-emerald-400">
                <FiCalendar className="w-5 h-5" />
              </div>
            </div>

            <div
              onClick={() => navigate("/admin-add-club")}
              className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:border-diu-emerald/50 transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Campus Clubs
                </p>
                <p className="text-3xl font-bold text-diu-emerald dark:text-emerald-400 mt-2 tabular-nums">
                  {totalClubs}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-diu-emerald dark:text-emerald-400">
                <FiShield className="w-5 h-5" />
              </div>
            </div>

            <div
              onClick={() => navigate("/admin-user-management")}
              className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:border-diu-emerald/50 transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Registered Students
                </p>
                <p className="text-3xl font-bold text-diu-navy dark:text-white mt-2 tabular-nums">
                  {registeredUsers}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-diu-navy/10 dark:bg-slate-800 flex items-center justify-center text-diu-navy dark:text-slate-200">
                <FiUsers className="w-5 h-5" />
              </div>
            </div>

            <div
              onClick={() => navigate("/admin-pending-events")}
              className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm hover:border-amber-400 transition cursor-pointer flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pending Approval
                </p>
                <p className="text-3xl font-bold text-diu-gold mt-2 tabular-nums">
                  {pendingEvents}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-900/30 flex items-center justify-center text-diu-gold">
                <FiClock className="w-5 h-5" />
              </div>
            </div>
          </section>
        )}

        {/* Upcoming Approved Events */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-diu-navy dark:text-white">
                Upcoming Approved Events
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {Math.min(upcomingEvents.length, 10)} of {upcomingEvents.length} scheduled events
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin-approved-events")}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-diu-emerald dark:text-emerald-400 hover:underline self-start sm:self-auto"
            >
              View all approved events <FiArrowRight className="w-4 h-4" />
            </button>
          </div>

          {upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No upcoming events scheduled.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {upcomingEvents.slice(0, 10).map((event) => (
                <div
                  key={event.id}
                  onClick={() => navigate(`/event/${event.id}`)}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-diu-emerald/60 transition cursor-pointer flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <h3 className="font-semibold text-diu-navy dark:text-white truncate">
                      {event.title}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5 mt-1">
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                        {formatDate(event.startingTime)}
                      </p>
                      {event.location && (
                        <p className="flex items-center gap-1.5 truncate">
                          <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 text-xs font-semibold shrink-0">
                    Approved
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default AdminDashboard;
