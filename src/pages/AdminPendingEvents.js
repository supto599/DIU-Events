import React, { useState, useEffect } from "react";
import { db } from "../lib/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
} from "firebase/firestore";
import { FaCheck, FaTimes, FaSearch } from "react-icons/fa";
import { FiCalendar, FiMapPin, FiX } from "react-icons/fi";
import AdminNavBar from "../components/organisms/AdminNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { useToast } from "../hooks/useToast";
import { formatDateTime, formatTime } from "../utils";

export default function AdminPendingEvents() {
  const addToast = useToast();
  const [events, setEvents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const eventsRef = collection(db, "events");
      const q = query(eventsRef, where("status", "==", "pending"));
      const snapshot = await getDocs(q);
      const eventsData = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      setEvents(eventsData);
    } catch (error) {
      console.error("Error fetching events:", error);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleAction = async (id, approve) => {
    try {
      const eventRef = doc(db, "events", id);

      if (approve) {
        await updateDoc(eventRef, { status: "approved", approved: true });
        addToast("Event approved and published!", "success");
      } else {
        await deleteDoc(eventRef);
        addToast("Event rejected and removed.", "info");
      }

      setEvents((prev) => prev.filter((e) => e.id !== id));
    } catch (error) {
      console.error("Error updating/deleting event:", error);
      addToast("Failed to process event action.", "error");
    }
  };

  const filteredEvents = events.filter((event) =>
    (event.title || "").toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-gold">
            Event Moderation Queue
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-1">
            <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white">
              Pending Events
            </h1>
            <span className="px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold self-start sm:self-auto tabular-nums">
              {filteredEvents.length} awaiting review
            </span>
          </div>

          <div className="relative mt-5 max-w-xl">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Search pending events..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-10 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear search"
              >
                <FiX className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="space-y-4">
            {filteredEvents.map((event) => (
              <div
                key={event.id}
                className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-4 min-w-0">
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-20 h-20 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-diu-navy to-diu-emerald text-white flex items-center justify-center shrink-0">
                      <FiCalendar className="w-6 h-6 opacity-85" />
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                        {event.approved ? "Approved" : "Pending"}
                      </span>
                    </div>
                    <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white truncate">
                      {event.title}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                      {formatDateTime(event.startingTime)} |{" "}
                      {formatTime(event.endTime)}
                    </p>
                    {event.location && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1">
                        <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                        {event.location}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleAction(event.id, true)}
                    className="px-4 py-2.5 bg-diu-emerald hover:bg-diu-emerald-dark text-white rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <FaCheck className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAction(event.id, false)}
                    className="px-4 py-2.5 bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 dark:hover:bg-red-700 dark:hover:text-white rounded-xl text-sm font-semibold inline-flex items-center gap-1.5 transition"
                  >
                    <FaTimes className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            No pending events found.
          </div>
        )}
      </main>
    </div>
  );
}
