import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-diu-navy/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 flex items-center justify-center">
              <img
                src="/assets/images/lightLogo.svg"
                className="block dark:hidden w-full h-full object-contain"
                alt="DIU Events"
              />
              <img
                src="/assets/images/darkLogo.svg"
                className="hidden dark:block w-full h-full object-contain"
                alt="DIU Events"
              />
            </div>
            <div>
              <h2 className="font-serif text-lg font-bold text-diu-navy dark:text-white">
                DIU Events
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Student Clubs, Seminars & Campus Life · Daffodil International University
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-medium">
            <Link
              to="/home"
              className="hover:text-diu-emerald dark:hover:text-emerald-400 transition"
            >
              Home
            </Link>
            <Link
              to="/student-explore"
              className="hover:text-diu-emerald dark:hover:text-emerald-400 transition"
            >
              Explore
            </Link>
            <Link
              to="/student-profile"
              className="hover:text-diu-emerald dark:hover:text-emerald-400 transition"
            >
              My Profile
            </Link>
            <a
              href="#clubs-preview"
              className="hover:text-diu-emerald dark:hover:text-emerald-400 transition"
            >
              Clubs
            </a>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200 dark:border-slate-800 pt-5 flex flex-col sm:flex-row justify-between items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>© {new Date().getFullYear()} Daffodil International University · Campus Events Portal</span>
          <span>Academic & Student Activities</span>
        </div>
      </div>
    </footer>
  );
}
