import React, { useState, useEffect } from "react";
import { FaSearch, FaTrash, FaEnvelope } from "react-icons/fa";
import { FiX } from "react-icons/fi";
import { db, auth } from "../lib/firebase";
import { collection, onSnapshot, deleteDoc, doc } from "firebase/firestore";
import { sendPasswordResetEmail } from "firebase/auth";
import AdminNavBar from "../components/organisms/AdminNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { useToast } from "../hooks/useToast";
import { deleteUserAccount } from "../services/backendApi";

export default function AdminUserManagement() {
  const addToast = useToast();
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
      const usersData = snapshot.docs.map((d) => ({
        id: d.id,
        ...d.data(),
      }));
      setUsers(usersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      (user.name || user.fullName || "")
        .toLowerCase()
        .includes(searchTerm.toLowerCase()) ||
      (user.email || "").toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this user?")) return;
    try {
      await deleteUserAccount(id);
      addToast("User Auth account and profile deleted!", "success");
    } catch (backendErr) {
      if (
        backendErr.status === 400 ||
        backendErr.status === 401 ||
        backendErr.status === 403
      ) {
        addToast(backendErr.message, "error");
        return;
      }
      console.warn(
        "Backend user deletion unavailable, deleting Firestore record only:",
        backendErr.message
      );
      try {
        await deleteDoc(doc(db, "users", id));
        addToast(
          "User Firestore profile deleted. Run the Node backend for Auth deletion.",
          "info"
        );
      } catch (error) {
        console.error("Error deleting user:", error);
        addToast("Failed to delete user.", "error");
      }
    }
  };

  const handleResetPassword = async (email) => {
    if (!email) return;
    try {
      await sendPasswordResetEmail(auth, email);
      addToast(`Password reset link sent to ${email}`, "success");
    } catch (error) {
      console.error("Error sending reset link:", error);
      addToast("Failed to send password reset link.", "error");
    }
  };

  const roleBadgeStyle = (role) => {
    if (role === "admin") {
      return "bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800";
    }
    if (role === "club") {
      return "bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
    }
    return "bg-diu-navy/10 dark:bg-slate-800 text-diu-navy dark:text-slate-200 border-diu-navy/15 dark:border-slate-700";
  };

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <AdminNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Directory &amp; Account Administration
          </p>
          <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
            User Management
          </h1>

          <div className="mt-6 flex flex-col md:flex-row gap-4 md:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search name or email..."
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

            <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
              {[
                { key: "all", label: `All (${users.length})` },
                {
                  key: "student",
                  label: `Students (${users.filter((u) => u.role === "student").length})`,
                },
                {
                  key: "club",
                  label: `Clubs (${users.filter((u) => u.role === "club").length})`,
                },
                {
                  key: "admin",
                  label: `Admins (${users.filter((u) => u.role === "admin").length})`,
                },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRoleFilter(tab.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    roleFilter === tab.key
                      ? "bg-white dark:bg-[#131C2E] text-diu-navy dark:text-emerald-300 shadow-sm"
                      : "text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" className="h-44" />
            <Skeleton variant="card" className="h-44" />
            <Skeleton variant="card" className="h-44" />
          </div>
        ) : filteredUsers.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredUsers.map((user) => {
              const displayName = user.name || user.fullName || "Unnamed User";
              const initial = (displayName || user.email || "U")
                .charAt(0)
                .toUpperCase();
              const photo = user.photoURL || user.logoUrl;

              return (
                <div
                  key={user.id}
                  className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start gap-3.5">
                    {photo ? (
                      <img
                        src={photo}
                        alt={displayName}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-diu-navy text-white font-serif text-xl font-bold flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-serif text-base font-bold text-diu-navy dark:text-white truncate">
                          {displayName}
                        </h2>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border capitalize shrink-0 ${roleBadgeStyle(
                            user.role
                          )}`}
                        >
                          {user.role || "user"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {user.email || "No Email"}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {user.department && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
                            {user.department}
                          </span>
                        )}
                        {user.studentId && (
                          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium tabular-nums">
                            {user.studentId}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => handleResetPassword(user.email)}
                      className="flex-1 bg-diu-navy/10 hover:bg-diu-navy text-diu-navy hover:text-white dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-diu-emerald dark:hover:text-white px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <FaEnvelope className="w-3.5 h-3.5" /> Reset Password
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(user.id)}
                      className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 dark:hover:bg-red-700 dark:hover:text-white px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <FaTrash className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            No matching users found.
          </div>
        )}
      </main>
    </div>
  );
}
