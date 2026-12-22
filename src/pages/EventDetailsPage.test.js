import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import EventDetailsPage from "./EventDetailsPage";

jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: { uid: "student-1" } }),
}));
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));
jest.mock("../components/molecules/NavBar", () => () => null);
jest.mock("../components/organisms/Footer", () => () => null);

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  getDoc: jest.fn(),
  updateDoc: jest.fn(),
  arrayUnion: jest.fn(),
  arrayRemove: jest.fn(),
  serverTimestamp: jest.fn(),
  writeBatch: jest.fn(),
}));

let batch;

beforeEach(() => {
  jest.clearAllMocks();
  doc.mockImplementation((_db, ...segments) => ({
    path: segments.join("/"),
  }));
  arrayUnion.mockImplementation((val) => ({ arrayUnion: val }));
  arrayRemove.mockImplementation((val) => ({ arrayRemove: val }));
  serverTimestamp.mockReturnValue("server-time");
  batch = {
    update: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
    commit: jest.fn().mockResolvedValue(undefined),
  };
  writeBatch.mockReturnValue(batch);
});

test("displays event details and toggles event registration", async () => {
  getDoc
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        title: "AI Research Seminar",
        description: "Deep dive into LLMs",
        location: "Conference Room 302",
        clubId: "club-1",
        startingTime: { seconds: 1_800_000_000 },
        endTime: { seconds: 1_800_007_200 },
        interestedUsers: [],
        lovedUsers: [],
        reactCount: 4,
      }),
    })
    .mockResolvedValueOnce({
      exists: () => false,
    })
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ name: "DIU AI Society" }),
    })
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        fullName: "Test Student",
        studentId: "123-45-6789",
        department: "Computer Science and Engineering",
        photoURL: "https://example.com/student.jpg",
      }),
    });
  updateDoc.mockResolvedValue(undefined);

  render(
    <MemoryRouter
      initialEntries={["/event/event-1"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/event/:eventId" element={<EventDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText("AI Research Seminar")).toBeInTheDocument();
  expect(screen.getByText("DIU AI Society")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /join event/i }));

  await waitFor(() => {
    expect(batch.update).toHaveBeenCalledWith(
      { path: "events/event-1" },
      { interestedUsers: { arrayUnion: "student-1" } }
    );
  });
  expect(batch.update).toHaveBeenCalledWith(
    { path: "users/student-1" },
    { registeredEvents: { arrayUnion: "event-1" } }
  );
  expect(batch.set).toHaveBeenCalledWith(
    { path: "events/event-1/registrations/student-1" },
    expect.objectContaining({
      studentUid: "student-1",
      fullName: "Test Student",
      studentId: "123-45-6789",
      department: "Computer Science and Engineering",
      registeredAt: "server-time",
    })
  );
  expect(batch.commit).toHaveBeenCalled();
  expect(
    await screen.findByRole("button", { name: /request pending/i })
  ).toBeInTheDocument();
});

test("removes the registration snapshot when a student unregisters", async () => {
  getDoc
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({
        title: "AI Research Seminar",
        description: "Deep dive into LLMs",
        location: "Conference Room 302",
        clubId: "club-1",
        startingTime: { seconds: 1_800_000_000 },
        endTime: { seconds: 1_800_007_200 },
        interestedUsers: ["student-1"],
        lovedUsers: [],
        reactCount: 0,
      }),
    })
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ status: "approved" }),
    })
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ name: "DIU AI Society" }),
    })
    .mockResolvedValueOnce({
      exists: () => true,
      data: () => ({ status: "approved" }),
    });

  render(
    <MemoryRouter
      initialEntries={["/event/event-1"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/event/:eventId" element={<EventDetailsPage />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(await screen.findByRole("button", { name: /registered/i }));

  await waitFor(() => {
    expect(batch.delete).toHaveBeenCalledWith({
      path: "events/event-1/registrations/student-1",
    });
  });
  expect(batch.update).toHaveBeenCalledWith(
    { path: "events/event-1" },
    { interestedUsers: { arrayRemove: "student-1" } }
  );
  expect(batch.update).toHaveBeenCalledWith(
    { path: "users/student-1" },
    { registeredEvents: { arrayRemove: "event-1" } }
  );
  expect(batch.commit).toHaveBeenCalled();
});
