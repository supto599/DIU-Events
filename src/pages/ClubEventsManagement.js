import React, { useEffect, useState } from "react";
import {
  FaPlus,
  FaTrash,
  FaEdit,
  FaUsers,
  FaCheck,
  FaTimes,
} from "react-icons/fa";
import { FiCalendar, FiHeart, FiMapPin, FiUsers, FiX } from "react-icons/fi";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  query,
  where,
  writeBatch,
  onSnapshot,
} from "firebase/firestore";
import { db, auth } from "../lib/firebase";
import ClubNavBar from "../components/organisms/ClubNavBar";
import Skeleton from "../components/atoms/Skeleton";
import { useToast } from "../hooks/useToast";
import { toDateSafe } from "../utils";

export default function EventsManagement() {
  const addToast = useToast();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [registrationRecords, setRegistrationRecords] = useState([]);
  const [loadingRegistrations, setLoadingRegistrations] = useState(false);
  const [registrationError, setRegistrationError] = useState("");
  const [updatingRegistrationUid, setUpdatingRegistrationUid] = useState(null);

  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    date: "",
    endDate: "",
    location: "",
    status: "pending",
    poster: "",
    imageFile: null,
    restricted: false,
    reactCount: 0,
  });

  const formatDateOnly = (tsOrStr) => {
    const d = toDateSafe(tsOrStr);
    if (!d) return "";
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const toMidnightDate = (yyyyMmDd) => {
    if (!yyyyMmDd) return null;
    const [y, m, d] = yyyyMmDd.split("-").map((n) => parseInt(n, 10));
    return new Date(y, m - 1, d, 0, 0, 0, 0);
  };

  useEffect(() => {
    const user = auth?.currentUser || null;
    const eventsRef = collection(db, "events");
    const eventsQuery = user?.uid
      ? query(eventsRef, where("clubId", "==", user.uid))
      : eventsRef;

    const unsubscribe = onSnapshot(
      eventsQuery,
      (snap) => {
        const list = snap.docs.map((d) => {
          const data = d.data();
          const status =
            typeof data.status === "string"
              ? data.status
              : data.approved
              ? "approved"
              : "pending";

          return {
            id: d.id,
            title: data.title || "",
            description: data.description || "",
            date: data.startingTime ? formatDateOnly(data.startingTime) : "",
            endDate: data.endTime ? formatDateOnly(data.endTime) : "",
            status,
            location: data.location || "",
            poster: data.imageUrl || "",
            restricted: Boolean(data.restricted),
            reactCount: data.reactCount || 0,
            interestedUsers: data.interestedUsers || [],
            lovedUsers: data.lovedUsers || [],
          };
        });

        setEvents(list);
        setLoading(false);
      },
      (error) => {
        console.error("Failed to listen to club events:", error);
        addToast("Failed to load club events.", "error");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [addToast]);

  useEffect(() => {
    if (!selectedEventId) {
      setRegistrationRecords([]);
      setLoadingRegistrations(false);
      return undefined;
    }

    setRegistrationRecords([]);
    setRegistrationError("");
    setLoadingRegistrations(true);
    const registrationsRef = collection(
      db,
      "events",
      selectedEventId,
      "registrations"
    );
    const unsubscribe = onSnapshot(
      registrationsRef,
      (registrationSnap) => {
        setRegistrationRecords(
          registrationSnap.docs.map((registrationDoc) => ({
            uid: registrationDoc.id,
            ...registrationDoc.data(),
          }))
        );
        setLoadingRegistrations(false);
      },
      (error) => {
        console.error("Error listening to event registrations:", error);
        setRegistrationError("Could not load the registered students list.");
        setLoadingRegistrations(false);
        addToast("Failed to load event registrations.", "error");
      }
    );

    return () => unsubscribe();
  }, [selectedEventId, addToast]);

  const handleToggleRegistrations = (event) => {
    if (selectedEventId === event.id) {
      setSelectedEventId(null);
      setRegistrationError("");
      return;
    }

    setSelectedEventId(event.id);
  };

  const selectedEvent = events.find((event) => event.id === selectedEventId);
  const registrationsByUid = new Map(
    registrationRecords.map((registration) => [registration.uid, registration])
  );
  const legacyRegistrations = selectedEvent
    ? selectedEvent.interestedUsers
        .filter((uid) => !registrationsByUid.has(uid))
        .map((uid) => ({
          uid,
          studentUid: uid,
          fullName: "",
          studentId: "",
          department: "",
          photoURL: "",
          status: "pending",
          legacy: true,
        }))
    : [];
  const selectedRegistrations = selectedEvent
    ? [...registrationRecords, ...legacyRegistrations]
    : [];

  const handleReviewRegistration = async (event, student, status) => {
    setUpdatingRegistrationUid(student.uid);
    try {
      const registrationRef = doc(
        db,
        "events",
        event.id,
        "registrations",
        student.uid
      );
      const batch = writeBatch(db);
      const review = { status, reviewedAt: serverTimestamp() };
      if (student.legacy) {
        batch.set(registrationRef, { studentUid: student.uid, ...review });
      } else {
        batch.update(registrationRef, review);
      }
      await batch.commit();
      addToast(
        status === "approved"
          ? "Event registration approved."
          : "Event registration rejected.",
        "success"
      );
    } catch (error) {
      console.error("Error reviewing event registration:", error);
      addToast("Could not update event registration.", "error");
    } finally {
      setUpdatingRegistrationUid(null);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (editingEvent) {
      setEditingEvent({ ...editingEvent, [name]: value });
    } else {
      setNewEvent({ ...newEvent, [name]: value });
    }
  };

  const handlePosterChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (editingEvent) {
        setEditingEvent({
          ...editingEvent,
          poster: reader.result,
          imageFile: file,
        });
      } else {
        setNewEvent({ ...newEvent, poster: reader.result, imageFile: file });
      }
    };
    reader.readAsDataURL(file);
  };

  const uploadImage = async (photo) => {
    if (!photo || !(photo instanceof File)) return "";
    const formData = new FormData();
    formData.append("file", photo);
    formData.append("upload_preset", "diu_profile");
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/da4tktbus/image/upload`,
      { method: "POST", body: formData }
    );
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data?.error?.message || "Failed to upload event poster.");
    }
    return data.secure_url;
  };

  const handleAddEvent = async () => {
    if (!newEvent.title || !newEvent.date) {
      addToast("Title and Start Date are required!", "error");
      return;
    }

    const startingDate = toMidnightDate(newEvent.date) || new Date();
    const endingDate =
      toMidnightDate(newEvent.endDate) || new Date(startingDate);
    if (endingDate < startingDate) {
      addToast("End date cannot be earlier than Start date.", "error");
      return;
    }

    setSaving(true);
    try {
      const imageUrl = await uploadImage(newEvent.imageFile);
      const user = auth?.currentUser || null;

      const payload = {
        title: newEvent.title,
        description: newEvent.description || "",
        startingTime: Timestamp.fromDate(startingDate),
        endTime: Timestamp.fromDate(endingDate),
        location: newEvent.location || "",
        imageUrl: imageUrl || "",
        clubId: user?.uid || "some_club_id",
        approved: false,
        status: "pending",
        restricted: newEvent.restricted || false,
        interestedUsers: [],
        lovedUsers: [],
        reactCount: newEvent.reactCount || 0,
        createdAt: serverTimestamp(),
      };

      const ref = await addDoc(collection(db, "events"), payload);

      setEvents((prev) => [
        ...prev,
        {
          id: ref.id,
          title: payload.title,
          description: payload.description,
          date: formatDateOnly(payload.startingTime),
          endDate: formatDateOnly(payload.endTime),
          status: payload.status,
          location: payload.location,
          poster: payload.imageUrl,
          reactCount: payload.reactCount,
          interestedUsers: payload.interestedUsers,
          lovedUsers: payload.lovedUsers,
        },
      ]);

      setNewEvent({
        title: "",
        description: "",
        date: "",
        endDate: "",
        location: "",
        status: "pending",
        poster: "",
        imageFile: null,
        restricted: false,
        reactCount: 0,
      });
      setShowModal(false);
      addToast("Event submitted for admin approval!", "success");
    } catch (err) {
      console.error("Error adding event:", err);
      addToast("Failed to create event.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingEvent.title || !editingEvent.date) {
      addToast("Title and Start Date are required!", "error");
      return;
    }

    const startingDate = toMidnightDate(editingEvent.date) || new Date();
    const endingDate =
      toMidnightDate(editingEvent.endDate) || new Date(startingDate);
    if (endingDate < startingDate) {
      addToast("End date cannot be earlier than Start date.", "error");
      return;
    }

    setSaving(true);
    try {
      const imageUrl =
        editingEvent.imageFile instanceof File
          ? await uploadImage(editingEvent.imageFile)
          : editingEvent.poster || "";

      const updates = {
        title: editingEvent.title,
        description: editingEvent.description || "",
        location: editingEvent.location || "",
        startingTime: Timestamp.fromDate(startingDate),
        endTime: Timestamp.fromDate(endingDate),
        imageUrl,
        approved: editingEvent.status === "approved",
        status: editingEvent.status,
        restricted: Boolean(editingEvent.restricted),
      };

      await updateDoc(doc(db, "events", editingEvent.id), updates);

      setEvents((prev) =>
        prev.map((e) =>
          e.id === editingEvent.id
            ? {
                ...e,
                ...updates,
                poster: imageUrl,
                date: formatDateOnly(updates.startingTime),
                endDate: formatDateOnly(updates.endTime),
              }
            : e
        )
      );

      setEditingEvent(null);
      setShowModal(false);
      addToast("Event updated successfully!", "success");
    } catch (err) {
      console.error("Error saving edit:", err);
      addToast("Failed to update event.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Are you sure you want to delete this event?")) return;
    try {
      const registrationsSnap = await getDocs(
        collection(db, "events", id, "registrations")
      );
      for (let index = 0; index < registrationsSnap.docs.length; index += 500) {
        const batch = writeBatch(db);
        registrationsSnap.docs
          .slice(index, index + 500)
          .forEach((registrationDoc) => batch.delete(registrationDoc.ref));
        await batch.commit();
      }

      await deleteDoc(doc(db, "events", id));
      setEvents((prev) => prev.filter((e) => e.id !== id));
      addToast("Event deleted.", "info");
    } catch (err) {
      console.error("Error deleting:", err);
      addToast("Failed to delete event.", "error");
    }
  };

  const statusStyles = (status) => {
    if (status === "approved") {
      return "bg-emerald-50 dark:bg-emerald-900/40 text-diu-emerald dark:text-emerald-300 border-emerald-200 dark:border-emerald-800";
    }
    if (status === "rejected") {
      return "bg-red-50 dark:bg-red-900/40 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800";
    }
    return "bg-amber-50 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800";
  };

  return (
    <div className="min-h-screen bg-diu-paper dark:bg-[#0B1220]">
      <ClubNavBar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-diu-emerald dark:text-emerald-400">
              Club Event Management
            </p>
            <h1 className="font-serif text-3xl font-bold text-diu-navy dark:text-white mt-1">
              Events Management
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Create, edit, and track approval status of your club&apos;s campus events.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingEvent(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-diu-emerald hover:bg-diu-emerald-dark text-white font-semibold text-sm shadow-sm transition self-start sm:self-auto"
          >
            <FaPlus className="w-3.5 h-3.5" /> Create Event
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
          </div>
        ) : events.length === 0 ? (
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-slate-500 dark:text-slate-400">
            No events created yet. Click &ldquo;Create Event&rdquo; to submit your first event.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {events.map((event) => (
              <div
                key={event.id}
                className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
              >
                <div className="relative h-44 w-full bg-gradient-to-br from-diu-navy to-diu-emerald overflow-hidden">
                  {event.poster ? (
                    <img
                      src={event.poster}
                      alt={event.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-white/85 gap-1.5">
                      <FiCalendar className="w-7 h-7 opacity-80" />
                      <span className="text-[11px] font-semibold uppercase tracking-widest">
                        No Event Poster
                      </span>
                    </div>
                  )}
                  <span
                    className={`absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold border capitalize backdrop-blur-sm ${statusStyles(
                      event.status
                    )}`}
                  >
                    {event.status}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <h2 className="font-serif text-lg font-bold text-diu-navy dark:text-white mb-2 line-clamp-2">
                    {event.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mb-3 line-clamp-2">
                    {event.description || "No description provided."}
                  </p>

                  <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400 mb-4 tabular-nums">
                    <p className="flex items-center gap-2">
                      <FiCalendar className="w-3.5 h-3.5 text-diu-gold shrink-0" />
                      <span>
                        {event.date}
                        {event.endDate && event.endDate !== event.date
                          ? ` – ${event.endDate}`
                          : ""}
                      </span>
                    </p>
                    {event.location && (
                      <p className="flex items-center gap-2 truncate">
                        <FiMapPin className="w-3.5 h-3.5 text-diu-emerald shrink-0" />
                        <span className="truncate">{event.location}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-5 py-3 mb-3 border-y border-slate-100 dark:border-slate-800 text-sm font-semibold text-slate-600 dark:text-slate-300">
                    <span className="inline-flex items-center gap-2">
                      <FiUsers className="w-4 h-4 text-diu-emerald" />
                      {event.interestedUsers.length} total requests
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <FiHeart className="w-4 h-4 text-red-500" />
                      {event.reactCount || event.lovedUsers.length} reactions
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={loadingRegistrations}
                    onClick={() => handleToggleRegistrations(event)}
                    className="w-full mb-3 px-3 py-2 rounded-lg border border-diu-emerald/30 text-diu-emerald dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 disabled:opacity-60 text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
                  >
                    <FaUsers className="w-3.5 h-3.5" />
                    {selectedEventId === event.id
                      ? "Hide registered students"
                      : "View registered students"}
                  </button>

                  {selectedEventId === event.id && (
                    <div className="mb-4 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                      <h3 className="text-sm font-semibold text-diu-navy dark:text-white mb-2">
                        Event Requests &amp; Registrations (
                        {selectedRegistrations.length})
                      </h3>
                      {!loadingRegistrations && !registrationError && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                          {selectedRegistrations.filter(
                            (student) => (student.status || "pending") === "pending"
                          ).length}{" "}
                          pending
                        </p>
                      )}
                      {loadingRegistrations ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Loading students...
                        </p>
                      ) : registrationError ? (
                        <p className="text-xs text-red-600 dark:text-red-300">
                          {registrationError}
                        </p>
                      ) : selectedRegistrations.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No students have registered yet.
                        </p>
                      ) : (
                        <ul className="space-y-2 max-h-52 overflow-y-auto">
                          {selectedRegistrations.map((student) => {
                            const status = student.status || "pending";
                            return (
                            <li
                              key={student.uid}
                              className="flex items-center justify-between gap-2.5 text-xs"
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                {student.photoURL ? (
                                  <img
                                    src={student.photoURL}
                                    alt=""
                                    className="w-8 h-8 rounded-full object-cover"
                                  />
                                ) : (
                                  <span className="w-8 h-8 rounded-full bg-diu-navy text-white flex items-center justify-center font-semibold shrink-0">
                                    {(student.fullName || "?")
                                      .trim()
                                      .charAt(0)
                                      .toUpperCase()}
                                  </span>
                                )}
                                <span className="min-w-0">
                                  <span className="block font-semibold text-slate-700 dark:text-slate-200 truncate">
                                    {student.fullName || "Student profile unavailable"}
                                  </span>
                                  <span className="block text-slate-500 dark:text-slate-400 truncate">
                                    {[student.studentId, student.department]
                                      .filter(Boolean)
                                      .join(" · ") || student.studentUid}
                                  </span>
                                </span>
                              </span>
                              <span className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`capitalize font-semibold ${
                                    status === "approved"
                                      ? "text-emerald-700 dark:text-emerald-300"
                                      : status === "rejected"
                                      ? "text-red-600 dark:text-red-300"
                                      : "text-amber-700 dark:text-amber-300"
                                  }`}
                                >
                                  {status}
                                </span>
                                {status !== "approved" && (
                                  <button
                                    type="button"
                                    disabled={updatingRegistrationUid === student.uid}
                                    onClick={() =>
                                      handleReviewRegistration(
                                        event,
                                        student,
                                        "approved"
                                      )
                                    }
                                    className="px-2 py-1 rounded bg-emerald-600 text-white disabled:opacity-50"
                                  >
                                    <FaCheck className="w-3 h-3" />
                                    <span className="sr-only">Accept</span>
                                  </button>
                                )}
                                {status !== "rejected" && (
                                  <button
                                    type="button"
                                    disabled={updatingRegistrationUid === student.uid}
                                    onClick={() =>
                                      handleReviewRegistration(
                                        event,
                                        student,
                                        "rejected"
                                      )
                                    }
                                    className="px-2 py-1 rounded bg-red-600 text-white disabled:opacity-50"
                                  >
                                    <FaTimes className="w-3 h-3" />
                                    <span className="sr-only">Reject</span>
                                  </button>
                                )}
                              </span>
                            </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="flex gap-2 mt-auto pt-3 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEvent({ ...event, imageFile: null });
                        setShowModal(true);
                      }}
                      className="flex-1 bg-diu-navy hover:bg-diu-navy-dark dark:bg-slate-800 dark:hover:bg-slate-700 text-white px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <FaEdit className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(event.id)}
                      className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 dark:bg-red-950/30 dark:text-red-300 dark:border-red-900 dark:hover:bg-red-700 dark:hover:text-white px-3 py-2 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <FaTrash className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-[#131C2E] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between mb-5 pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-serif text-2xl font-bold text-diu-navy dark:text-white">
                {editingEvent ? "Edit Event" : "Create Event"}
              </h2>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close modal"
              >
                <FiX className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                  Event Title
                </label>
                <input
                  type="text"
                  name="title"
                  placeholder="Title"
                  value={editingEvent ? editingEvent.title : newEvent.title}
                  onChange={handleInputChange}
                  className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={3}
                  placeholder="Description"
                  value={
                    editingEvent ? editingEvent.description : newEvent.description
                  }
                  onChange={handleInputChange}
                  className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm resize-none focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    name="date"
                    value={editingEvent ? editingEvent.date : newEvent.date}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    name="endDate"
                    value={editingEvent ? editingEvent.endDate : newEvent.endDate}
                    onChange={handleInputChange}
                    className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1">
                  Venue / Location
                </label>
                <input
                  type="text"
                  name="location"
                  placeholder="Location"
                  value={editingEvent ? editingEvent.location : newEvent.location}
                  onChange={handleInputChange}
                  className="w-full p-3 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-diu-emerald"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                  Event Poster
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePosterChange}
                  className="block w-full text-sm text-slate-600 dark:text-slate-300 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-diu-navy/10 file:text-diu-navy dark:file:bg-slate-800 dark:file:text-emerald-300 hover:file:bg-diu-navy/20"
                />
              </div>

              {(editingEvent ? editingEvent.poster : newEvent.poster) && (
                <img
                  src={editingEvent ? editingEvent.poster : newEvent.poster}
                  alt="Preview"
                  className="w-full h-44 object-cover rounded-xl border border-slate-200 dark:border-slate-700"
                />
              )}
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={editingEvent ? handleSaveEdit : handleAddEvent}
                className="px-5 py-2.5 rounded-xl bg-diu-emerald hover:bg-diu-emerald-dark text-white text-sm font-semibold transition disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editingEvent
                  ? "Save Changes"
                  : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
