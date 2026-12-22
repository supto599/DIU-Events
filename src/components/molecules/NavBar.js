import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { signOut } from "firebase/auth";
import { FiLogOut, FiMoon, FiSun, FiUser, FiMenu, FiX } from "react-icons/fi";
import { auth, db } from "../../lib/firebase";
import { useAuth } from "../../hooks/useAuth";

export default function NavBar({ className = "" }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState("light");
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [profileInfo, setProfileInfo] = useState({ name: "", photoURL: "" });
  const profileRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchUserData = async () => {
      if (!user) {
        setProfileInfo({ name: "", photoURL: "" });
        return;
      }
      try {
        const userRef = doc(db, "users", user.uid);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const data = userSnap.data();
          setProfileInfo({
            name: data.fullName || data.displayName || data.name || user.displayName || "Student",
            photoURL: data.photoURL || user.photoURL || "",
          });
        } else {
          setProfileInfo({
            name: user.displayName || "Student",
            photoURL: user.photoURL || "",
          });
        }
      } catch (error) {
        console.error("Error fetching user data:", error);
      }
    };
    fetchUserData();
  }, [user]);

  useEffect(() => {
    const storedTheme = localStorage.getItem("theme");
    if (
      storedTheme === "dark" ||
      (!storedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ) {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    } else {
      setTheme("light");
      document.documentElement.classList.remove("dark");
    }
  }, []);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setIsProfileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const toggleTheme = () => {
    if (theme === "light") {
      setTheme("dark");
      localStorage.setItem("theme", "dark");
      document.documentElement.classList.add("dark");
    } else {
      setTheme("light");
      localStorage.setItem("theme", "light");
      document.documentElement.classList.remove("dark");
    }
  };

  const menuItems = user
    ? [
        { name: "Home", path: "/home" },
        { name: "Explore", path: "/student-explore" },
        { name: "My Profile", path: "/student-profile" },
      ]
    : [
        { name: "Sign In", path: "/login" },
        { name: "Register", path: "/register" },
      ];

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setIsMenuOpen(false);
      setIsProfileOpen(false);
      navigate("/login");
    } catch (error) {
      console.error("Error signing out:", error);
    }
  };

  const initials = (profileInfo.name || user?.email || "S")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <nav
      className={`sticky top-0 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 w-full z-40 ${className}`}
    >
      <div className="h-1 bg-gradient-to-r from-diu-navy via-diu-emerald to-diu-gold" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
        {/* Left: Hamburger + DIU Crest & Wordmark */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsMenuOpen((prev) => !prev)}
            className="md:hidden p-2 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Toggle Menu"
          >
            {isMenuOpen ? <FiX className="w-6 h-6" /> : <FiMenu className="w-6 h-6" />}
          </button>

          <Link
            to={user ? "/home" : "/login"}
            className="flex items-center gap-3 group"
          >
            <div className="w-10 h-10 rounded-lg bg-diu-navy/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 flex items-center justify-center">
              <img
                src="/assets/images/lightLogo.svg"
                className="block dark:hidden w-full h-full object-contain"
                alt="DIU Events Logo"
              />
              <img
                src="/assets/images/darkLogo.svg"
                className="hidden dark:block w-full h-full object-contain"
                alt="DIU Events Logo"
              />
            </div>
            <div className="leading-tight">
              <span className="block font-serif text-lg font-bold text-diu-navy dark:text-white tracking-tight">
                DIU Events
              </span>
              <span className="hidden sm:block text-[11px] font-medium uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                Campus Portal
              </span>
            </div>
          </Link>
        </div>

        {/* Desktop navigation + controls */}
        <div className="hidden md:flex items-center gap-6">
          <div className="flex items-center gap-1">
            {menuItems.map((item) => {
              const active = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition-colors ${
                    active
                      ? "bg-diu-navy/10 text-diu-navy dark:bg-diu-emerald/15 dark:text-emerald-300"
                      : "text-slate-600 dark:text-slate-300 hover:text-diu-navy dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-3 pl-3 border-l border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition"
              aria-label="Toggle Theme"
            >
              {theme === "dark" ? (
                <FiSun className="w-4 h-4 text-amber-400" />
              ) : (
                <FiMoon className="w-4 h-4 text-diu-navy" />
              )}
            </button>

            {user && (
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen((prev) => !prev)}
                  className="flex items-center gap-2.5 pl-1 pr-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 hover:border-diu-emerald/50 bg-white dark:bg-slate-800 transition"
                  aria-label="Account menu"
                >
                  {profileInfo.photoURL ? (
                    <img
                      src={profileInfo.photoURL}
                      alt={profileInfo.name}
                      className="w-8 h-8 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-diu-navy text-white text-xs font-bold flex items-center justify-center">
                      {initials}
                    </div>
                  )}
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-200 max-w-[120px] truncate">
                    {profileInfo.name || "Student"}
                  </span>
                </button>

                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-700 shadow-lg rounded-xl py-1.5 z-50">
                    <Link
                      to="/student-profile"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FiUser className="w-4 h-4 text-diu-emerald" />
                      My Profile
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex items-center gap-2 w-full text-left px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <FiLogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden bg-white dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 px-4 pt-3 pb-4 space-y-1.5">
          {menuItems.map((item) => {
            const active = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={() => setIsMenuOpen(false)}
                className={`block px-3.5 py-2.5 rounded-lg text-sm font-semibold ${
                  active
                    ? "bg-diu-navy/10 text-diu-navy dark:bg-diu-emerald/20 dark:text-emerald-300"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {item.name}
              </Link>
            );
          })}

          <div className="flex items-center justify-between pt-3 mt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium"
            >
              {theme === "dark" ? (
                <>
                  <FiSun className="w-4 h-4 text-amber-400" /> Light Mode
                </>
              ) : (
                <>
                  <FiMoon className="w-4 h-4 text-diu-navy" /> Dark Mode
                </>
              )}
            </button>

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700"
              >
                <FiLogOut className="w-4 h-4" />
                Sign Out
              </button>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
