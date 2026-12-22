import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { collection, getDocs, query, where } from "firebase/firestore";
import { FiArrowRight, FiCalendar, FiUsers, FiAward } from "react-icons/fi";
import { db } from "../../lib/firebase";
import { toDateSafe } from "../../utils";

export default function HeroSection() {
  const navigate = useNavigate();
  const [highlights, setHighlights] = useState({
    upcomingCount: null,
    clubsCount: null,
  });

  useEffect(() => {
    const fetchHighlights = async () => {
      try {
        const now = new Date();
        const [eventsSnap, clubsSnap] = await Promise.all([
          getDocs(query(collection(db, "events"), where("approved", "==", true))),
          getDocs(query(collection(db, "users"), where("role", "==", "club"))),
        ]);

        const upcoming = eventsSnap.docs.filter((d) => {
          const start = toDateSafe(d.data().startingTime);
          return start && start >= now;
        }).length;

        setHighlights({
          upcomingCount: upcoming,
          clubsCount: clubsSnap.size,
        });
      } catch (err) {
        console.error("Failed to fetch campus highlights:", err);
      }
    };

    fetchHighlights();
  }, []);

  const handleJoinClubClick = () => {
    const section = document.getElementById("clubs-preview");
    if (section) {
      section.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate("/student-explore");
    }
  };

  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-white via-slate-50 to-emerald-50/40 dark:from-[#0F172A] dark:via-[#0B1220] dark:to-[#0E1E1B] border-b border-slate-200/80 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Editorial Text Content */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-diu-navy/10 dark:bg-diu-emerald/15 border border-diu-navy/15 dark:border-diu-emerald/30 text-diu-navy dark:text-emerald-300 text-xs font-semibold uppercase tracking-wider">
            <FiAward className="w-3.5 h-3.5 text-diu-gold" />
            Daffodil International University · Student Life
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight text-diu-navy dark:text-white leading-[1.15]">
            Discover Campus Events, Seminars &amp; Student Societies
          </h1>

          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
            Stay connected with university workshops, hackathons, cultural fests, and academic club activities across Daffodil Smart City.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => navigate("/student-explore")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-diu-emerald hover:bg-diu-emerald-dark text-white font-semibold shadow-sm transition"
            >
              Explore Events
              <FiArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleJoinClubClick}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-diu-navy/25 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-diu-navy dark:text-slate-100 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              Browse Clubs
            </button>
          </div>
        </div>

        {/* Academic Campus Highlights Card */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-[#131C2E] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 sm:p-7">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                  Live Campus Snapshot
                </p>
                <h2 className="font-serif text-xl font-bold text-diu-navy dark:text-white mt-0.5">
                  Academic Activity Board
                </h2>
              </div>
              <div className="w-10 h-10 rounded-lg bg-diu-navy/5 dark:bg-slate-800 p-1.5 flex items-center justify-center">
                <img
                  src="/assets/images/lightLogo.svg"
                  alt="DIU Crest"
                  className="block dark:hidden w-full h-full object-contain"
                />
                <img
                  src="/assets/images/darkLogo.svg"
                  alt="DIU Crest"
                  className="hidden dark:block w-full h-full object-contain"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 my-5">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-4">
                <div className="flex items-center gap-2 text-diu-navy dark:text-slate-300 text-xs font-semibold uppercase tracking-wide">
                  <FiCalendar className="w-4 h-4 text-diu-emerald" />
                  Upcoming
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-diu-navy dark:text-white">
                  {highlights.upcomingCount === null ? "—" : highlights.upcomingCount}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Approved events
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 p-4">
                <div className="flex items-center gap-2 text-diu-navy dark:text-slate-300 text-xs font-semibold uppercase tracking-wide">
                  <FiUsers className="w-4 h-4 text-diu-gold" />
                  Societies
                </div>
                <p className="mt-2 text-2xl sm:text-3xl font-bold tabular-nums text-diu-navy dark:text-white">
                  {highlights.clubsCount === null ? "—" : highlights.clubsCount}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Active campus clubs
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate("/student-profile")}
              className="w-full py-2.5 px-4 rounded-lg bg-diu-navy/5 hover:bg-diu-navy/10 dark:bg-slate-800 dark:hover:bg-slate-700 text-diu-navy dark:text-slate-200 text-sm font-semibold flex items-center justify-between transition"
            >
              <span>View your registered events &amp; clubs</span>
              <FiArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
