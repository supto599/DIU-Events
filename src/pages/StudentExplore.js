import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  FaSearch,
  FaUsers,
  FaPlus,
  FaMinus,
  FaClock,
  FaCheck,
  FaTimes,
} from "react-icons/fa";
import { FiCalendar, FiMapPin, FiX, FiArrowRight } from "react-icons/fi";
import NavBar from "../components/molecules/NavBar";
import Footer from "../components/organisms/Footer";
import Skeleton from "../components/atoms/Skeleton";
import { auth, db } from "../lib/firebase";
import { useToast } from "../hooks/useToast";
import { isEventApproved, toDateSafe } from "../utils";
import {
  registerForEvent,
  unregisterFromEvent,
} from "../services/eventRegistration";
import {
  doc,
  getDoc,
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";

export default function StudentExplore() {
  const navigate = useNavigate();
  const addToast = useToast();
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("all"); // all | events | clubs
  const [selectedType, setSelectedType] = useState("All");
  const [clubs, setClubs] = useState([]);
  const [events, setEvents] = useState([]);
  const [registeredEvents, setRegisteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const currentUid = auth.currentUser?.uid;

  useEffect(() => {
    const fetchData = async () => {
      if (!currentUid) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const studentSnap = await getDoc(doc(db, "users", currentUid));
        const studentData = studentSnap.data() || {};
        setRegisteredEvents(studentData.registeredEvents || []);

        const clubsQuery = query(
          collection(db, "users"),
          where("role", "==", "club")
        );
        const clubsSnap = await getDocs(clubsQuery);
        const clubsData = clubsSnap.docs.map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            name: data.name || "Unnamed Club",
            description: data.description || "",
            membersList: data.members || [],
            memberRequests: data.memberRequests || [],
            members: data.members?.length || 0,
            logoUrl: data.logoUrl || "",
          };
        });
        setClubs(clubsData);

        const eventsQuery = query(
          collection(db, "events"),
          where("approved", "==", true)
        );
        const eventsSnap = await getDocs(eventsQuery);
        const now = new Date();
        const upcomingEventDocs = eventsSnap.docs
          .filter((docSnap) => {
            const event = docSnap.data();
            const startTime = toDateSafe(event.startingTime);
            return isEventApproved(event) && startTime && startTime >= now;
          });
        const eventsData = await Promise.all(
          upcomingEventDocs.map(async (docSnap) => {
            const data = docSnap.data();
            const startTime = toDateSafe(data.startingTime);
            const registrationSnap = await getDoc(
              doc(db, "events", docSnap.id, "registrations", currentUid)
            );
            const registrationStatus = registrationSnap.exists()
              ? registrationSnap.data().status || "pending"
              : data.interestedUsers?.includes(currentUid) ||
                studentData.registeredEvents?.includes(docSnap.id)
              ? "pending"
              : "none";

            return {
              id: docSnap.id,
              title: data.title || "Untitled Event",
              description: data.description || "",
              club:
                clubsData.find((c) => c.id === data.clubId)?.name ||
                (data.clubId === "diu-academic-calendar"
                  ? "DIU Academic Office"
                  : data.clubId === "diu-official-events"
                  ? "Daffodil International University"
                  : data.clubId === "diu-students-hub"
                  ? "DIU Student Hub"
                  : "Campus Society"),
              date: startTime ? startTime.toLocaleDateString() : "",
              time: startTime
                ? startTime.toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })
                : "",
              venue: data.location || "",
              type: data.type || "",
              imageUrl: data.imageUrl || "",
              interestedUsers: data.interestedUsers || [],
              registrationStatus,
            };
          })
        );
        setEvents(eventsData);
      } catch (err) {
        console.error(err);
        addToast("Failed to load campus directory.", "error");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [currentUid, addToast]);

  const getClubMembershipStatus = (club) => {
    if (!currentUid) return "join";
    if (club.membersList?.includes(currentUid)) return "joined";
    if (club.memberRequests?.includes(currentUid)) return "pending";
    return "join";
  };

  const handleJoinLeave = async (club) => {
    if (!currentUid) return;
    const studentRef = doc(db, "users", currentUid);
    const clubRef = doc(db, "users", club.id);
    const status = getClubMembershipStatus(club);

    try {
      if (status === "joined" || status === "pending") {
        await updateDoc(studentRef, { selectedClubs: arrayRemove(club.id) });
        await updateDoc(clubRef, {
          members: arrayRemove(currentUid),
          memberRequests: arrayRemove(currentUid),
        });
        setClubs((prev) =>
          prev.map((c) =>
            c.id === club.id
              ? {
                  ...c,
                  membersList: c.membersList.filter((id) => id !== currentUid),
                  memberRequests: c.memberRequests.filter(
                    (id) => id !== currentUid
                  ),
                  members:
                    status === "joined" ? Math.max(c.members - 1, 0) : c.members,
                }
              : c
          )
        );
        addToast(
          status === "joined"
            ? `Left ${club.name}.`
            : `Cancelled join request for ${club.name}.`,
          "info"
        );
      } else {
        await updateDoc(studentRef, { selectedClubs: arrayUnion(club.id) });
        await updateDoc(clubRef, { memberRequests: arrayUnion(currentUid) });
        setClubs((prev) =>
          prev.map((c) =>
            c.id === club.id
              ? { ...c, memberRequests: [...c.memberRequests, currentUid] }
              : c
          )
        );
        addToast(`Join request sent to ${club.name}!`, "success");
      }
    } catch (err) {
      console.error(err);
      addToast("Failed to update club membership.", "error");
    }
  };

  const isRegisteredForEvent = (event) =>
    event.registrationStatus === "pending" ||
    event.registrationStatus === "approved" ||
    (!event.registrationStatus &&
      (event.interestedUsers?.includes(currentUid) ||
        registeredEvents.includes(event.id)));

  const handleRegisterEvent = async (event) => {
    if (!currentUid) return;
    const status =
      event.registrationStatus ||
      (isRegisteredForEvent(event) ? "pending" : "none");

    if (status === "rejected") {
      addToast("This event registration request was rejected.", "error");
      return;
    }

    try {
      if (status === "pending" || status === "approved") {
        await unregisterFromEvent(event.id, auth.currentUser);
        setRegisteredEvents((prev) => prev.filter((id) => id !== event.id));
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === event.id
              ? {
                  ...ev,
                  registrationStatus: "none",
                  interestedUsers: ev.interestedUsers.filter(
                    (id) => id !== currentUid
                  ),
                }
              : ev
          )
        );
        addToast(
          status === "pending"
            ? `Cancelled your request for ${event.title}.`
            : `Unregistered from ${event.title}.`,
          "info"
        );
      } else {
        await registerForEvent(event.id, auth.currentUser);
        setRegisteredEvents((prev) => [...prev, event.id]);
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === event.id
              ? {
                  ...ev,
                  registrationStatus: "pending",
                  interestedUsers: [...ev.interestedUsers, currentUid],
                }
              : ev
          )
        );
        addToast(`Request sent to ${event.club} for ${event.title}.`, "success");
      }
    } catch (err) {
      console.error(err);
      addToast("Failed to update event registration.", "error");
    }
  };

  const eventTypes = [
    "All",
    ...Array.from(new Set(events.map((e) => e.type).filter(Boolean))),
  ];

  const filteredClubs = clubs.filter(
    (club) =>
      club.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      club.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredEvents = events.filter((event) => {
    const matchesSearch =
      event.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.club.toLowerCase().includes(searchTerm.toLowerCase()) ||
      event.venue.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = selectedType === "All" || event.type === selectedType;
    return matchesSearch && matchesType;
  });

  const showEvents = activeTab === "all" || activeTab === "events";
  const showClubs = activeTab === "all" || activeTab === "clubs";

  return (
    <div className="min-h-screen flex flex-col bg-diu-paper dark:bg-[#0B1220]">
      <NavBar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Directory Header */}
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
            Campus Directory
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-diu-navy dark:text-white mt-1">
            Explore Clubs &amp; Upcoming Events
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 max-w-2xl">
            Browse approved Daffodil International University seminars, competitions, and student-led societies.
          </p>

          {/* Search & Tabs */}
          <div className="mt-6 flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            <div className="relative flex-1 max-w-xl">
              <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search by event title, venue, or club name..."
                className="w-full pl-11 pr-10 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-diu-emerald text-sm"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  <FiX className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 self-start">
              {[
                { key: "all", label: "All" },
                { key: "events", label: `Events (${filteredEvents.length})` },
                { key: "clubs", label: `Clubs (${filteredClubs.length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                    activeTab === tab.key
                      ? "bg-white dark:bg-[#131C2E] text-diu-navy dark:text-emerald-300 shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-diu-navy dark:hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {eventTypes.length > 1 && showEvents && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Category:
              </span>
              {eventTypes.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setSelectedType(type)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                    selectedType === type
                      ? "bg-diu-emerald text-white border-diu-emerald"
                      : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-diu-emerald/50"
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          )}
        </div>

        {loading ? (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <Skeleton variant="card" />
              <Skeleton variant="card" />
              <Skeleton variant="card" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <Skeleton variant="card" />
              <Skeleton variant="card" />
              <Skeleton variant="card" />
            </div>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Events Section */}
            {showEvents && (
              <section>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="font-serif text-2xl font-bold text-diu-navy dark:text-white">
                    Upcoming Events
                  </h2>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredEvents.length} {filteredEvents.length === 1 ? "event" : "events"}
                  </span>
                </div>

                {filteredEvents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredEvents.map((event) => {
                      const status =
                        event.registrationStatus ||
                        (isRegisteredForEvent(event) ? "pending" : "none");
                      return (
                        <div
                          key={event.id}
                          className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:shadow-md hover:border-diu-navy/30 dark:hover:border-diu-emerald/40 transition-all duration-200 overflow-hidden flex flex-col"
                        >
                          <div
                            onClick={() => navigate(`/event/${event.id}`)}
                            className="h-40 w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden cursor-pointer relative"
                          >
                            {event.imageUrl ? (
                              <img
                                src={event.imageUrl}
                                alt={event.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1.5">
                                <FiCalendar className="w-7 h-7 opacity-80" />
                                <span className="text-[11px] font-semibold uppercase tracking-widest opacity-90">
                                  DIU Campus Event
                                </span>
                              </div>
                            )}
                            {event.type && (
                              <span className="absolute top-3 left-3 px-2.5 py-1 text-[11px] font-semibold rounded-full bg-white/95 dark:bg-slate-900/90 text-diu-navy dark:text-emerald-300 shadow-sm">
                                {event.type}
                              </span>
                            )}
                          </div>

                          <div className="p-5 flex-1 flex flex-col">
                            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400 mb-1">
                              {event.club}
                            </p>
                            <h3
                              onClick={() => navigate(`/event/${event.id}`)}
                              className="font-serif text-lg font-bold text-diu-navy dark:text-white mb-2 cursor-pointer hover:text-diu-emerald dark:hover:text-emerald-400 transition-colors line-clamp-2"
                            >
                              {event.title}
                            </h3>

                            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 mb-4">
                              <p className="flex items-center gap-2 tabular-nums">
                                <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                                <span>
                                  {event.date} {event.time && `· ${event.time}`}
                                </span>
                              </p>
                              {event.venue && (
                                <p className="flex items-center gap-2 truncate">
                                  <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                                  <span className="truncate">{event.venue}</span>
                                </p>
                              )}
                            </div>

                            <div className="mt-auto flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                              <button
                                type="button"
                                disabled={status === "rejected"}
                                onClick={() => handleRegisterEvent(event)}
                                className={`flex-1 px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition disabled:opacity-70 disabled:cursor-not-allowed ${
                                  status === "pending" || status === "approved"
                                    ? "bg-emerald-50 dark:bg-emerald-900/30 text-diu-emerald dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-300"
                                    : status === "rejected"
                                    ? "bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-300 border border-red-200 dark:border-red-800"
                                    : "bg-diu-emerald hover:bg-diu-emerald-dark text-white"
                                }`}
                              >
                                {status === "pending" ? (
                                  <>
                                    <FaClock className="w-3 h-3" /> Pending (Cancel)
                                  </>
                                ) : status === "approved" ? (
                                  <>
                                    <FaCheck className="w-3 h-3" /> Registered
                                  </>
                                ) : status === "rejected" ? (
                                  <>
                                    <FaTimes className="w-3 h-3" /> Rejected
                                  </>
                                ) : (
                                  "Request to Join"
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/event/${event.id}`)}
                                className="px-3.5 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-diu-navy dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold inline-flex items-center gap-1 transition"
                              >
                                Details <FiArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 dark:text-slate-400">
                    No matching upcoming events found.
                  </div>
                )}
              </section>
            )}

            {/* Clubs Section */}
            {showClubs && (
              <section>
                <div className="flex items-center justify-between mb-5">
                  <h2 className="font-serif text-2xl font-bold text-diu-navy dark:text-white">
                    Campus Clubs &amp; Societies
                  </h2>
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                    {filteredClubs.length} {filteredClubs.length === 1 ? "club" : "clubs"}
                  </span>
                </div>

                {filteredClubs.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredClubs.map((club) => {
                      const status = getClubMembershipStatus(club);
                      return (
                        <div
                          key={club.id}
                          className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:shadow-md hover:border-diu-navy/30 dark:hover:border-diu-emerald/40 p-6 transition-all duration-200 flex flex-col"
                        >
                          <div
                            onClick={() => navigate(`/club/${club.id}`)}
                            className="flex items-start gap-4 mb-4 cursor-pointer group"
                          >
                            <div className="w-14 h-14 rounded-xl bg-diu-navy/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
                              {club.logoUrl ? (
                                <img
                                  src={club.logoUrl}
                                  alt={club.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="font-serif text-xl font-bold text-diu-navy dark:text-emerald-400">
                                  {(club.name || "C").charAt(0).toUpperCase()}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0">
                              <h3 className="font-serif text-lg font-bold text-diu-navy dark:text-white group-hover:text-diu-emerald dark:group-hover:text-emerald-400 transition-colors truncate">
                                {club.name}
                              </h3>
                              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-1 tabular-nums">
                                <FaUsers className="text-diu-emerald" />
                                {club.members} Members
                              </p>
                            </div>
                          </div>

                          <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 line-clamp-3 flex-1">
                            {club.description || "Official DIU student organization."}
                          </p>

                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleJoinLeave(club)}
                              className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition ${
                                status === "joined"
                                  ? "bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 dark:hover:bg-red-700 dark:hover:text-white"
                                  : status === "pending"
                                  ? "bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800"
                                  : "bg-diu-navy hover:bg-diu-navy-dark dark:bg-diu-emerald dark:hover:bg-diu-emerald-dark text-white"
                              }`}
                            >
                              {status === "joined" ? (
                                <>
                                  <FaMinus className="w-3 h-3" /> Leave
                                </>
                              ) : status === "pending" ? (
                                <>
                                  <FaClock className="w-3.5 h-3.5" /> Pending
                                </>
                              ) : (
                                <>
                                  <FaPlus className="w-3 h-3" /> Join
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/club/${club.id}`)}
                              className="px-3.5 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-diu-navy dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold inline-flex items-center gap-1 transition"
                            >
                              View <FiArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-slate-500 dark:text-slate-400">
                    No matching campus clubs found.
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
