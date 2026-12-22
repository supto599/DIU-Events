import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import StudentExplore from "./StudentExplore";

jest.mock("../lib/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "student-1" } },
}));
jest.mock("../components/molecules/NavBar", () => () => null);
jest.mock("../components/organisms/Footer", () => () => null);
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
  arrayUnion: jest.fn(),
  arrayRemove: jest.fn(),
}));

beforeEach(() => {
  collection.mockReturnValue({});
  doc.mockReturnValue({});
  query.mockImplementation((ref) => ref);
  where.mockReturnValue({});
});

test("filters clubs and events and switches tabs in StudentExplore", async () => {
  const futureDate = new Date(Date.now() + 86_400_000);
  getDoc
    .mockResolvedValueOnce({
      data: () => ({ registeredEvents: [] }),
    })
    .mockResolvedValue({
      exists: () => false,
    });

  getDocs
    .mockResolvedValueOnce({
      docs: [
        {
          id: "club-1",
          data: () => ({
            name: "DIU Computer & Programming Club",
            description: "Coding & algorithms",
            members: ["student-1"],
            memberRequests: [],
          }),
        },
      ],
    })
    .mockResolvedValueOnce({
      docs: [
        {
          id: "event-1",
          data: () => ({
            title: "DIU TakeOff Contest",
            clubId: "club-1",
            approved: true,
            location: "AB4 Auditorium",
            type: "Contest",
            startingTime: { toDate: () => futureDate },
            interestedUsers: [],
          }),
        },
      ],
    });

  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <StudentExplore />
    </MemoryRouter>
  );

  expect(await screen.findByText("DIU TakeOff Contest")).toBeInTheDocument();
  expect(
    screen.getAllByText("DIU Computer & Programming Club").length
  ).toBeGreaterThanOrEqual(1);

  fireEvent.click(screen.getByRole("button", { name: /clubs \(1\)/i }));
  await waitFor(() => {
    expect(screen.queryByText("DIU TakeOff Contest")).not.toBeInTheDocument();
  });
  expect(
    screen.getByText("DIU Computer & Programming Club")
  ).toBeInTheDocument();
});
