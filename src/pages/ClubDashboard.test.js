import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  MemoryRouter,
  Route,
  Routes,
  useSearchParams,
} from "react-router-dom";
import { getDocs, onSnapshot } from "firebase/firestore";
import ClubDashboard from "./ClubDashboard";

jest.mock("../lib/firebase", () => ({ db: {}, auth: {} }));
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: { uid: "club-1" }, loading: false }),
}));
jest.mock("../components/organisms/ClubNavBar", () => () => null);

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(() => ({})),
  doc: jest.fn(() => ({})),
  query: jest.fn((ref) => ref),
  where: jest.fn(() => ({})),
  onSnapshot: jest.fn(),
  getDocs: jest.fn(),
}));

function PendingRequestsTab() {
  const [searchParams] = useSearchParams();
  return (
    <div>
      {searchParams.get("tab") === "pending"
        ? "Pending requests tab"
        : "Members tab"}
    </div>
  );
}

test("shows pending requests and opens their management tab", async () => {
  const futureDate = new Date(Date.now() + 86_400_000);
  const pastDate = new Date(Date.now() - 86_400_000);

  onSnapshot.mockImplementation((_ref, onNext) => {
    onNext({
      exists: () => true,
      data: () => ({
        name: "ITM Club",
        members: ["s1", "s2", "s3"],
        memberRequests: ["student-1"],
      }),
    });
    return jest.fn();
  });

  getDocs.mockResolvedValue({
    forEach: (cb) => {
      cb({
        data: () => ({
          startingTime: { toDate: () => futureDate },
          status: "approved",
          approved: true,
        }),
      });
      cb({
        data: () => ({
          startingTime: { toDate: () => pastDate },
          status: "pending",
          approved: false,
        }),
      });
    },
  });

  render(
    <MemoryRouter
      initialEntries={["/club-dashboard"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/club-dashboard" element={<ClubDashboard />} />
        <Route
          path="/club-members-management"
          element={<PendingRequestsTab />}
        />
      </Routes>
    </MemoryRouter>
  );

  await waitFor(() => {
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getAllByText("1")).toHaveLength(3);
  });
  expect(screen.getByText("Pending Requests")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /pending requests/i }));
  expect(await screen.findByText("Pending requests tab")).toBeInTheDocument();
});
