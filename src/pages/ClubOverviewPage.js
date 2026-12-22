import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { FaClock, FaMinus, FaPlus, FaUsers } from "react-icons/fa";
import {
  FiArrowLeft,
  FiArrowRight,
  FiCalendar,
  FiMail,
  FiMapPin,
} from "react-icons/fi";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import NavBar from "../components/molecules/NavBar";
import Footer from "../components/organisms/Footer";
import Skeleton from "../components/atoms/Skeleton";
import { formatDateTime, isEventApproved } from "../utils";

export default function ClubOverviewPage() {
  const { user } = useAuth();
  const addToast = useToast();
  const navigate = useNavigate();
  const { clubId } = useParams();

  const [clubData, setClubData] = useState(null);
  const [clubEvents, setClubEvents] = useState([]);
  const [membershipStatus, setMembershipStatus] = useState("join"); // join | pending | joined
  const [memberCount, setMemberCount] = useState(0);
  const [logoError, setLogoError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updatingMembership, setUpdatingMembership] = useState(false);

  useEffect(() => {
    const fetchClub = async () => {
      setLoading(true);
      try {
        const clubSnap = await getDoc(doc(db, "users", clubId));
        if (!clubSnap.exists() || clubSnap.data().role !== "club") {
          setClubData(null);
          setLoading(false);
          return;
        }

        const data = clubSnap.data();
        setClubData({ id: clubSnap.id, ...data });
        setMemberCount(data.members?.length || 0);
        setLogoError(false);

        if (user?.uid) {
          if (data.members?.includes(user.uid)) {
            setMembershipStatus("joined");
          } else if (data.memberRequests?.includes(user.uid)) {
            setMembershipStatus("pending");
          } else {
            setMembershipStatus("join");
          }
        }

        const eventsQuery = query(
          collection(db, "events"),
          where("clubId", "==", clubId),
          where("approved", "==", true)
        );
        const eventsSnap = await getDocs(eventsQuery);
        const list = eventsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter(isEventApproved);
        setClubEvents(list);
      } catch (err) {
        console.error("Failed to load club overview:", err);
        addToast("Failed to load club overview.", "error");
      } finally {
        setLoading(false);
      }
    };

    fetchClub();
  }, [clubId, user?.uid, addToast]);

  const handleMembershipAction = async () => {
    if (!user?.uid || !clubData) return;
    setUpdatingMembership(true);
    const studentRef = doc(db, "users", user.uid);
    const clubRef = doc(db, "users", clubData.id);

    try {
      if (membershipStatus === "joined" || membershipStatus === "pending") {
        await Promise.all([
          updateDoc(studentRef, { selectedClubs: arrayRemove(clubData.id) }),
          updateDoc(clubRef, {
            members: arrayRemove(user.uid),
            memberRequests: arrayRemove(user.uid),
          }),
        ]);
        if (membershipStatus === "joined") {
          setMemberCount((prev) => Math.max(prev - 1, 0));
        }
        setMembershipStatus("join");
        addToast(
          membershipStatus === "joined"
            ? `Left ${clubData.name}.`
            : `Cancelled join request for ${clubData.name}.`,
          "info"
        );
      } else {
        await Promise.all([
          updateDoc(studentRef, { selectedClubs: arrayUnion(clubData.id) }),
          updateDoc(clubRef, { memberRequests: arrayUnion(user.uid) }),
        ]);
        setMembershipStatus("pending");
        addToast(`Join request sent to ${clubData.name}!`, "success");
      }
    } catch (err) {
      console.error("Error updating club membership:", err);
      addToast("Could not update membership.", "error");
    } finally {
      setUpdatingMembership(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
        <NavBar />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <Skeleton variant="line" className="w-28 h-6" />
          <Skeleton variant="card" className="h-56" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" className="lg:col-span-2 h-64" />
            <Skeleton variant="card" className="h-56" />
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!clubData) {
    return (
      <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
        <NavBar />
        <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-16 text-center">
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10">
            <h1 className="font-serif text-2xl font-bold text-diu-navy dark:text-white mb-2">
              Club Not Found
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
              This club profile does not exist or may have been removed.
            </p>
            <button
              type="button"
              onClick={() => navigate("/student-explore")}
              className="px-5 py-2.5 rounded-lg bg-diu-navy text-white text-sm font-semibold hover:bg-diu-navy-dark transition"
            >
              Browse Clubs
            </button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const initial = (clubData.name || "C").trim().charAt(0).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-diu-navy dark:hover:text-white transition"
        >
          <FiArrowLeft className="w-4 h-4" />
          Back
        </button>

        {/* Club Header Card */}
        <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <div className="h-32 bg-gradient-to-r from-diu-navy via-diu-navy-dark to-diu-emerald relative">
            <div className="absolute top-4 right-5 hidden sm:inline-flex items-center px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white text-xs font-semibold uppercase tracking-wider">
              DIU Student Organization
            </div>
          </div>

          <div className="px-6 sm:px-8 pb-7">
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 mb-4">
              <div className="w-24 h-24 rounded-2xl border-4 border-white dark:border-[#131C2E] shadow-md bg-white overflow-hidden flex items-center justify-center shrink-0">
                {clubData.logoUrl && !logoError ? (
                  <img
                    src={clubData.logoUrl}
                    alt={clubData.name}
                    onError={() => setLogoError(true)}
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <span className="font-serif text-3xl font-bold text-diu-navy">
                    {initial}
                  </span>
                )}
              </div>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-bold text-diu-navy dark:text-white break-words">
              {clubData.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 mt-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 text-xs font-semibold tabular-nums">
                <FaUsers className="w-3.5 h-3.5" /> {memberCount} Members
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-diu-navy/10 dark:bg-slate-800 text-diu-navy dark:text-slate-200 text-xs font-semibold tabular-nums">
                <FiCalendar className="w-3.5 h-3.5 text-diu-gold" /> {clubEvents.length} Events
              </span>
            </div>
          </div>
        </section>

        {/* Two-Column Overview */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Description & Club Events */}
          <div className="lg:col-span-2 space-y-6">
            <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-diu-navy dark:text-white mb-4">
                About {clubData.name}
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {clubData.description ||
                  "Official student society at Daffodil International University."}
              </p>
            </section>

            <section className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-diu-navy dark:text-white">
                  Events Organized
                </h2>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {clubEvents.length} {clubEvents.length === 1 ? "event" : "events"}
                </span>
              </div>

              {clubEvents.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {clubEvents.map((event) => (
                    <div
                      key={event.id}
                      onClick={() => navigate(`/event/${event.id}`)}
                      className="group rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-diu-emerald/60 transition cursor-pointer overflow-hidden flex flex-col"
                    >
                      <div className="h-32 w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden">
                        {event.imageUrl ? (
                          <img
                            src={event.imageUrl}
                            alt={event.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-white/80">
                            <FiCalendar className="w-7 h-7" />
                          </div>
                        )}
                      </div>
                      <div className="p-4 flex-1 flex flex-col">
                        <h3 className="font-serif font-bold text-diu-navy dark:text-white group-hover:text-diu-emerald transition line-clamp-2 mb-2">
                          {event.title}
                        </h3>
                        <div className="mt-auto space-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <p className="flex items-center gap-1.5 tabular-nums">
                            <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                            {formatDateTime(event.startingTime) || "Date TBD"}
                          </p>
                          {event.location && (
                            <p className="flex items-center gap-1.5 truncate">
                              <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                              <span className="truncate">{event.location}</span>
                            </p>
                          )}
                        </div>
                        <div className="mt-3 pt-2 border-t border-slate-200/60 dark:border-slate-700 flex items-center justify-between text-xs font-semibold text-diu-navy dark:text-emerald-400">
                          <span>View Event</span>
                          <FiArrowRight className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  This club hasn&apos;t published any approved events yet.
                </p>
              )}
            </section>
          </div>

          {/* Right: Sticky Membership & Contact Card */}
          <aside className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm h-fit lg:sticky lg:top-24 space-y-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
                Society Details
              </p>
              <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white mt-0.5">
                Membership &amp; Contact
              </h3>
            </div>

            <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 border-y border-slate-100 dark:border-slate-800 py-4">
              {clubData.email && (
                <div className="flex items-start gap-3">
                  <FiMail className="w-4 h-4 text-diu-emerald mt-0.5 shrink-0" />
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-slate-400 uppercase">
                      Official Email
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-100 break-all">
                      {clubData.email}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-3">
                <FaUsers className="w-4 h-4 text-diu-gold mt-0.5 shrink-0" />
                <div>
                  <span className="block text-xs font-semibold text-slate-400 uppercase">
                    Active Members
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100 tabular-nums">
                    {memberCount} {memberCount === 1 ? "member" : "members"}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={updatingMembership}
              onClick={handleMembershipAction}
              className={`w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-sm transition disabled:opacity-50 ${
                membershipStatus === "joined"
                  ? "bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 dark:hover:bg-red-700 dark:hover:text-white"
                  : membershipStatus === "pending"
                  ? "bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
                  : "bg-diu-emerald hover:bg-diu-emerald-dark text-white shadow-sm"
              }`}
            >
              {membershipStatus === "joined" ? (
                <>
                  <FaMinus className="w-3.5 h-3.5" /> Leave Club
                </>
              ) : membershipStatus === "pending" ? (
                <>
                  <FaClock className="w-3.5 h-3.5" /> Pending (Cancel)
                </>
              ) : (
                <>
                  <FaPlus className="w-3.5 h-3.5" /> Join Club
                </>
              )}
            </button>
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
