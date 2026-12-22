import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { FiArrowRight, FiCalendar, FiMapPin } from "react-icons/fi";
import { db } from "../../lib/firebase";
import Skeleton from "../atoms/Skeleton";
import { isEventApproved, toDateSafe } from "../../utils";

const SEMESTER_FILTERS = [
  "All",
  "Campus & Club",
  "Spring 2027",
  "Summer 2027",
  "Fall 2027",
];

export default function UpcommingEvents() {
  const [events, setEvents] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState("All");
  const [showAll, setShowAll] = useState(false);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    async function fetchUpcomingEvents() {
      setLoading(true);
      try {
        const eventsRef = query(
          collection(db, "events"),
          where("approved", "==", true)
        );
        const snap = await getDocs(eventsRef);
        const now = new Date();
        const eventData = snap.docs
          .map((doc) => ({ id: doc.id, ...doc.data() }))
          .filter((event) => {
            const startTime = toDateSafe(event.startingTime);
            return isEventApproved(event) && startTime && startTime >= now;
          })
          .sort(
            (a, b) =>
              toDateSafe(a.startingTime).getTime() -
              toDateSafe(b.startingTime).getTime()
          )
          .map((event) => {
            const startDate = toDateSafe(event.startingTime);
            const endDate = toDateSafe(event.endTime);
            const startStr = startDate.toLocaleDateString();
            const endStr = endDate ? endDate.toLocaleDateString() : "";
            const dateDisplay =
              endStr && endStr !== startStr ? `${startStr} – ${endStr}` : startStr;
            const timeDisplay =
              event.endTime && endStr === startStr
                ? startDate.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "";

            return {
              ...event,
              start: dateDisplay,
              timeDisplay,
              monthShort: startDate.toLocaleDateString("en-US", { month: "short" }),
              dayNum: startDate.getDate(),
              yearNum: startDate.getFullYear(),
            };
          });
        setEvents(eventData);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }
    fetchUpcomingEvents();
  }, []);

  const filteredEvents =
    selectedSemester === "All"
      ? events
      : selectedSemester === "Campus & Club"
      ? events.filter(
          (ev) =>
            !(ev.title || "").includes("(Spring 2027)") &&
            !(ev.title || "").includes("(Summer 2027)") &&
            !(ev.title || "").includes("(Fall 2027)")
        )
      : events.filter((ev) =>
          (ev.title || "").includes(`(${selectedSemester})`)
        );

  const visibleEvents =
    selectedSemester === "All" && !showAll
      ? filteredEvents.slice(0, 6)
      : filteredEvents;

  if (loading) {
    return (
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Skeleton variant="line" className="w-48 h-7 mb-6" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Skeleton variant="card" />
          <Skeleton variant="card" />
          <Skeleton variant="card" />
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-6 gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Academic Calendar
          </p>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-diu-navy dark:text-white">
            Upcoming Events
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {SEMESTER_FILTERS.map((sem) => (
            <button
              key={sem}
              type="button"
              onClick={() => {
                setSelectedSemester(sem);
                setShowAll(false);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                selectedSemester === sem
                  ? "bg-diu-navy text-white border-diu-navy dark:bg-diu-emerald dark:border-diu-emerald"
                  : "bg-white dark:bg-[#131C2E] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-diu-emerald/60"
              }`}
            >
              {sem}
            </button>
          ))}
          <button
            type="button"
            onClick={() => navigate("/student-explore")}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-diu-navy dark:text-emerald-400 hover:underline ml-2"
          >
            View full schedule <FiArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {visibleEvents.length === 0 ? (
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 dark:text-slate-400">
          No upcoming events scheduled right now. Explore past highlights or campus clubs!
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleEvents.map((event) => (
              <div
                key={event.id}
                onClick={() => navigate(`/event/${event.id}`)}
                className="group bg-white dark:bg-[#131C2E] rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:-translate-y-0.5 hover:border-diu-navy/30 dark:hover:border-diu-emerald/40 transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
              >
                <div className="relative h-40 w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden">
                  {event.imageUrl ? (
                    <img
                      src={event.imageUrl}
                      alt={event.title}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1.5">
                      <FiCalendar className="w-7 h-7 opacity-80" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest opacity-90">
                        DIU Academic Calendar · {event.yearNum}
                      </span>
                    </div>
                  )}

                  <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 rounded-lg px-2.5 py-1 text-center shadow-sm border border-slate-200/70 dark:border-slate-700">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                      {event.monthShort}
                    </span>
                    <span className="block text-base font-extrabold leading-none text-diu-navy dark:text-white tabular-nums">
                      {event.dayNum}
                    </span>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white group-hover:text-diu-emerald dark:group-hover:text-emerald-400 transition-colors line-clamp-2 mb-2">
                    {event.title}
                  </h3>

                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 mb-4">
                    {event.location && (
                      <p className="flex items-center gap-2 truncate">
                        <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </p>
                    )}
                    <p className="flex items-center gap-2 tabular-nums">
                      <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                      <span>{event.start}</span>
                      {event.timeDisplay && (
                        <span className="text-slate-400">· {event.timeDisplay}</span>
                      )}
                    </p>
                  </div>

                  <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-semibold text-diu-navy dark:text-emerald-400">
                    <span>View Event Details</span>
                    <FiArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {selectedSemester === "All" && filteredEvents.length > 6 && (
            <div className="mt-8 text-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="px-5 py-2.5 rounded-xl border border-diu-navy/25 dark:border-slate-700 bg-white dark:bg-[#131C2E] text-diu-navy dark:text-emerald-300 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              >
                {showAll
                  ? "Show fewer events"
                  : `Show all ${filteredEvents.length} upcoming events`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
