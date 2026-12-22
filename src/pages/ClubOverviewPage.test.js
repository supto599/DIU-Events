import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { arrayUnion, collection, doc, getDoc, getDocs, query, updateDoc, where } from "firebase/firestore";
import ClubOverviewPage from "./ClubOverviewPage";

jest.mock("../lib/firebase", () => ({ db: {} }));
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: { uid: "student-1" } }),
}));
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));
jest.mock("../components/molecules/NavBar", () => () => null);
jest.mock("../components/organisms/Footer", () => () => null);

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
  doc.mockImplementation((_db, col, id) => ({ path: `${col}/${id}` }));
  query.mockImplementation((ref) => ref);
  where.mockReturnValue({});
  arrayUnion.mockImplementation((val) => ({ arrayUnion: val }));
});

test("displays club overview, its events, and sends a join request", async () => {
  getDoc.mockResolvedValue({
    exists: () => true,
    id: "club-1",
    data: () => ({
      name: "DIU Robotics Club",
      email: "diurc@diu.edu.bd",
      role: "club",
      description: "Robotics & hardware innovation society.",
      members: ["s1", "s2"],
      memberRequests: [],
    }),
  });

  getDocs.mockResolvedValue({
    docs: [
      {
        id: "ev-1",
        data: () => ({
          title: "Robo Carnival 2027",
          approved: true,
          status: "approved",
          location: "AB4 Hall",
          startingTime: { seconds: 1_800_000_000 },
        }),
      },
    ],
  });
  updateDoc.mockResolvedValue(undefined);

  render(
    <MemoryRouter
      initialEntries={["/club/club-1"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/club/:clubId" element={<ClubOverviewPage />} />
      </Routes>
    </MemoryRouter>
  );

  expect(await screen.findByText("DIU Robotics Club")).toBeInTheDocument();
  expect(screen.getByText("Robo Carnival 2027")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /join club/i }));

  await waitFor(() => {
    expect(updateDoc).toHaveBeenCalledWith(
      { path: "users/club-1" },
      { memberRequests: { arrayUnion: "student-1" } }
    );
  });
  expect(
    await screen.findByRole("button", { name: /pending \(cancel\)/i })
  ).toBeInTheDocument();
});
