import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import ClubEventsManagement from "./ClubEventsManagement";

jest.mock("../lib/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "club-1" } },
}));
jest.mock("../components/organisms/ClubNavBar", () => () => null);
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(() => ({})),
  query: jest.fn((ref) => ref),
  where: jest.fn(() => ({})),
  doc: jest.fn(() => ({ path: "events/event-1" })),
  getDocs: jest.fn(),
  onSnapshot: jest.fn(),
  updateDoc: jest.fn(),
  addDoc: jest.fn(),
  deleteDoc: jest.fn(),
  serverTimestamp: jest.fn(() => "server-time"),
  writeBatch: jest.fn(),
  Timestamp: {
    fromDate: (d) => ({ toDate: () => d }),
  },
}));

beforeEach(() => {
  jest.clearAllMocks();
  collection.mockReturnValue({});
  query.mockImplementation((ref) => ref);
  doc.mockImplementation((_db, ...segments) => ({
    path: segments.join("/"),
  }));
  writeBatch.mockImplementation(() => ({
    update: jest.fn(),
    set: jest.fn(),
    delete: jest.fn(),
    commit: jest.fn().mockResolvedValue(undefined),
  }));
  serverTimestamp.mockReturnValue("server-time");
});

test("editing an event without choosing a new file preserves the existing poster URL", async () => {
  const existingUrl = "https://res.cloudinary.com/da4tktbus/image/upload/v1/poster.jpg";
  onSnapshot.mockImplementationOnce((_query, onNext) => {
    onNext({
      docs: [
        {
          id: "event-1",
          data: () => ({
            title: "Tech Fest",
            description: "Annual fest",
            startingTime: { toDate: () => new Date("2026-12-20T00:00:00Z") },
            endTime: { toDate: () => new Date("2026-12-21T00:00:00Z") },
            location: "Auditorium",
            imageUrl: existingUrl,
            approved: true,
            status: "approved",
            reactCount: 12,
          }),
        },
      ],
    });
    return jest.fn();
  });
  updateDoc.mockResolvedValue(undefined);

  render(<ClubEventsManagement />);

  fireEvent.click(await screen.findByRole("button", { name: /edit/i }));
  fireEvent.change(screen.getByPlaceholderText("Title"), {
    target: { value: "Tech Fest 2026" },
  });
  fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

  await waitFor(() => {
    expect(updateDoc).toHaveBeenCalledWith(
      doc({}, "events", "event-1"),
      expect.objectContaining({
        title: "Tech Fest 2026",
        imageUrl: existingUrl,
      })
    );
  });
});

test("shows event registration and reaction totals with the registered student list", async () => {
  onSnapshot
    .mockImplementationOnce((_query, onNext) => {
      onNext({
        docs: [
          {
            id: "event-1",
            data: () => ({
              title: "Tech Fest",
              startingTime: {
                toDate: () => new Date("2026-12-20T00:00:00Z"),
              },
              interestedUsers: ["student-1"],
              lovedUsers: ["student-1", "student-2"],
              reactCount: 2,
            }),
          },
        ],
      });
      return jest.fn();
    })
    .mockImplementationOnce((_ref, onNext) => {
      onNext({
        docs: [
          {
            id: "student-1",
            data: () => ({
              fullName: "Test Student",
              studentId: "123-45-6789",
              department: "Computer Science and Engineering",
              status: "pending",
            }),
          },
        ],
      });
      return jest.fn();
    });

  render(<ClubEventsManagement />);

  expect(await screen.findByText("1 total requests")).toBeInTheDocument();
  expect(screen.getByText("2 reactions")).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole("button", { name: /view registered students/i })
  );

  expect(await screen.findByText("Test Student")).toBeInTheDocument();
  expect(screen.getByText("123-45-6789 · Computer Science and Engineering")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Accept" }));
  await waitFor(() => {
    expect(writeBatch.mock.results[0].value.update).toHaveBeenCalledWith(
      { path: "events/event-1/registrations/student-1" },
      { status: "approved", reviewedAt: "server-time" }
    );
  });
  expect(writeBatch.mock.results[0].value.commit).toHaveBeenCalled();
});

test("allows a club to change an approved registration to rejected and back", async () => {
  let registrationListener;
  const registrationSnapshot = (status) => ({
    docs: [
      {
        id: "student-1",
        data: () => ({ fullName: "Test Student", status }),
      },
    ],
  });

  onSnapshot
    .mockImplementationOnce((_query, onNext) => {
      onNext({
        docs: [
          {
            id: "event-1",
            data: () => ({
              title: "Tech Fest",
              startingTime: {
                toDate: () => new Date("2026-12-20T00:00:00Z"),
              },
              interestedUsers: ["student-1"],
              lovedUsers: [],
            }),
          },
        ],
      });
      return jest.fn();
    })
    .mockImplementationOnce((_ref, onNext) => {
      registrationListener = onNext;
      onNext(registrationSnapshot("approved"));
      return jest.fn();
    });

  render(<ClubEventsManagement />);
  fireEvent.click(
    screen.getByRole("button", { name: /view registered students/i })
  );
  expect(await screen.findByText("approved")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Reject" }));
  await waitFor(() => {
    expect(writeBatch.mock.results[0].value.update).toHaveBeenCalledWith(
      { path: "events/event-1/registrations/student-1" },
      { status: "rejected", reviewedAt: "server-time" }
    );
  });

  act(() => registrationListener(registrationSnapshot("rejected")));
  expect(await screen.findByText("rejected")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Accept" }));

  await waitFor(() => {
    expect(writeBatch.mock.results[1].value.update).toHaveBeenCalledWith(
      { path: "events/event-1/registrations/student-1" },
      { status: "approved", reviewedAt: "server-time" }
    );
  });
});
