import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { db } from "../lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { FiArrowRight, FiCalendar, FiHeart, FiMapPin, FiUsers } from "react-icons/fi";
import AdminNavBar from "../components/organisms/AdminNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { formatDateTime, isEventApproved } from "../utils";

export default function AdminApprovedEvents() {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [departments, setDepartments] = useState([]);
  const [clubs, setClubs] = useState([]);
  const [selectedDepartment, setSelectedDepartment] = useState("All");
  const [selectedClub, setSelectedClub] = useState("All");

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const eventsSnap = await getDocs(collection(db, "events"));
        const eventsData = eventsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(isEventApproved);
        setEvents(eventsData);
        setFilteredEvents(eventsData);

        const usersRef = collection(db, "users");
        const [deptSnap, clubSnap] = await Promise.all([
          getDocs(query(usersRef, where("role", "==", "department"))),
          getDocs(query(usersRef, where("role", "==", "club"))),
        ]);

        const deptNames = deptSnap.docs.map((d) => d.data().name).filter(Boolean);
        const eventDepts = eventsData
          .map((e) => e.department)
          .filter(Boolean);
        setDepartments(["All", ...Array.from(new Set([...deptNames, ...eventDepts]))]);

        const clubOptions = clubSnap.docs.map((d) => ({
          id: d.id,
          name: d.data().name || d.id,
        }));
        setClubs([{ id: "All", name: "All Clubs" }, ...clubOptions]);
      } catch (error) {
        console.error("Error fetching approved events:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  useEffect(() => {
    let filtered = events;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter((e) =>
        (e.title || "").toLowerCase().includes(term)
      );
    }

    if (selectedDepartment !== "All") {
      filtered = filtered.filter((e) => e.department === selectedDepartment);
    }

    if (selectedClub !== "All") {
      filtered = filtered.filter((event) => event.clubId === selectedClub);
    }

    setFilteredEvents(filtered);
  }, [searchTerm, selectedDepartment, selectedClub, events]);

  const totalEvents = filteredEvents.length;
  const totalLoved = filteredEvents.reduce(
    (acc, e) => acc + (e.lovedUsers?.length || 0),
    0
  );
  const totalInterested = filteredEvents.reduce(
    (acc, e) => acc + (e.interestedUsers?.length || 0),
    0
  );

  const chartData = filteredEvents.slice(0, 8).map((ev) => ({
    name:
      (ev.title || "").length > 18
        ? `${ev.title.slice(0, 18)}…`
        : ev.title || "Event",
    Loved: ev.lovedUsers?.length || 0,
    Interested: ev.interestedUsers?.length || 0,
  }));

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header + Filters */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
              Campus Engagement Analytics
            </p>
            <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
              Approved Events
            </h1>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <input
              type="text"
              placeholder="Search events by title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            />
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            >
              {departments.map((dept, idx) => (
                <option key={idx} value={dept}>
                  {dept === "All" ? "All Departments" : dept}
                </option>
              ))}
            </select>
            <select
              value={selectedClub}
              onChange={(e) => setSelectedClub(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
            >
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
            <Skeleton variant="card" className="h-32" />
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Approved Events
                </p>
                <p className="text-3xl font-bold text-diu-navy dark:text-white mt-2 tabular-nums">
                  {totalEvents}
                </p>
              </div>
              <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Event Likes
                </p>
                <p className="text-3xl font-bold text-diu-emerald dark:text-emerald-400 mt-2 tabular-nums">
                  {totalLoved}
                </p>
              </div>
              <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Total Registered Students
                </p>
                <p className="text-3xl font-bold text-diu-gold mt-2 tabular-nums">
                  {totalInterested}
                </p>
              </div>
            </section>

            {/* Consolidated Engagement Overview Chart */}
            {chartData.length > 0 && (
              <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
                <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mb-4">
                  Engagement Overview
                </h2>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="Loved" fill="#007B3E" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="Interested" fill="#1B365D" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </section>
            )}

            {/* Approved Event Cards Grid */}
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredEvents.map((event) => (
                <div
                  key={event.id}
                  onClick={() => navigate(`/event/${event.id}`)}
                  className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:shadow-md hover:border-diu-emerald/50 transition overflow-hidden flex flex-col cursor-pointer"
                >
                  <div className="h-40 w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden">
                    {event.imageUrl ? (
                      <img
                        src={event.imageUrl}
                        alt={event.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1.5">
                        <FiCalendar className="w-7 h-7 opacity-80" />
                        <span className="text-[11px] font-semibold uppercase tracking-widest">
                          DIU Approved Event
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white mb-2 line-clamp-2">
                      {event.title}
                    </h3>
                    <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1 mb-4">
                      {event.location && (
                        <p className="flex items-center gap-1.5 truncate">
                          <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      )}
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                        {formatDateTime(event.startingTime)}
                      </p>
                    </div>

                    <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center gap-3 tabular-nums text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <FiHeart className="text-red-500" />
                          {event.lovedUsers?.length || 0}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <FiUsers className="text-diu-emerald" />
                          {event.interestedUsers?.length || 0}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-diu-navy dark:text-emerald-400">
                        View <FiArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
