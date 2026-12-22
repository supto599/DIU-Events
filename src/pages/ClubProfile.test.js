import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { auth } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { useToast } from "../hooks/useToast";
import ClubProfile from "./ClubProfile";

const mockAddToast = jest.fn();

jest.mock("../lib/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "club-1", email: "cpc@diu.edu.bd" } },
}));
jest.mock("../hooks/useAuth", () => ({ useAuth: jest.fn() }));
jest.mock("../hooks/useToast", () => ({ useToast: jest.fn() }));
jest.mock("../components/organisms/ClubNavBar", () => () => null);

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  updateDoc: jest.fn(),
}));

jest.mock("firebase/auth", () => ({
  EmailAuthProvider: { credential: jest.fn() },
  reauthenticateWithCredential: jest.fn(),
  updatePassword: jest.fn(),
  updateProfile: jest.fn(),
}));

function renderClubProfile() {
  return render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <ClubProfile />
    </MemoryRouter>
  );
}

beforeEach(() => {
  auth.currentUser = { uid: "club-1", email: "cpc@diu.edu.bd" };
  useAuth.mockReturnValue({
    user: { uid: "club-1", email: "cpc@diu.edu.bd" },
    loading: false,
  });
  useToast.mockReturnValue(mockAddToast);
  collection.mockReturnValue({});
  doc.mockReturnValue("user-doc-ref");
  query.mockImplementation((ref) => ref);
  where.mockReturnValue({});
  updateProfile.mockResolvedValue();
  updateDoc.mockResolvedValue();

  getDoc.mockResolvedValue({
    exists: () => true,
    data: () => ({
      name: "DIU Computer & Programming Club",
      email: "cpc@diu.edu.bd",
      description: "Competitive programming and software community.",
      members: ["s1", "s2"],
      logoUrl: "",
    }),
  });

  getDocs.mockResolvedValue({
    docs: [
      {
        id: "ev-1",
        data: () => ({
          title: "DIU Takeoff Contest",
          status: "approved",
          approved: true,
          startingTime: "2027-03-10",
        }),
      },
      {
        id: "ev-2",
        data: () => ({
          title: "AI Study Jam",
          status: "pending",
          approved: false,
          startingTime: "2027-04-12",
        }),
      },
    ],
  });
});

test("renders club details, public link, and events with status badges", async () => {
  renderClubProfile();

  expect(
    await screen.findByText("DIU Computer & Programming Club")
  ).toBeInTheDocument();
  expect(
    screen.getByText("Competitive programming and software community.")
  ).toBeInTheDocument();
  expect(screen.getByText("2 Members")).toBeInTheDocument();
  expect(screen.getByText("2 Events")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Public Page/i })).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: /Manage Events/i })
  ).toBeInTheDocument();
  expect(screen.getByText("DIU Takeoff Contest")).toBeInTheDocument();
  expect(screen.getByText("approved")).toBeInTheDocument();
  expect(screen.getByText("pending")).toBeInTheDocument();
});

test("reverts unsaved club name and description changes when Cancel is clicked", async () => {
  renderClubProfile();

  await screen.findByText("DIU Computer & Programming Club");
  fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));

  const nameInput = screen.getByLabelText(/Club Name/i);
  const descInput = screen.getByLabelText(/About Club/i);

  fireEvent.change(nameInput, { target: { value: "Temporary Unsaved Name" } });
  fireEvent.change(descInput, { target: { value: "Temporary Unsaved Bio" } });

  const cancelButtons = screen.getAllByRole("button", { name: /Cancel/i });
  fireEvent.click(cancelButtons[0]);

  expect(
    screen.getByText("DIU Computer & Programming Club")
  ).toBeInTheDocument();
  expect(
    screen.getByText("Competitive programming and software community.")
  ).toBeInTheDocument();
  expect(updateDoc).not.toHaveBeenCalled();
});

test("saves trimmed club name and description updates to Auth and Firestore", async () => {
  renderClubProfile();

  await screen.findByText("DIU Computer & Programming Club");
  fireEvent.click(screen.getByRole("button", { name: /Edit Profile/i }));

  fireEvent.change(screen.getByLabelText(/Club Name/i), {
    target: { value: "  DIU CPC Official  " },
  });
  fireEvent.change(screen.getByLabelText(/About Club/i), {
    target: { value: "  Updated club mission.  " },
  });

  const saveButtons = screen.getAllByRole("button", { name: /Save Changes/i });
  fireEvent.click(saveButtons[0]);

  await waitFor(() => {
    expect(updateProfile).toHaveBeenCalledWith(auth.currentUser, {
      displayName: "DIU CPC Official",
    });
  });
  expect(updateDoc).toHaveBeenCalledWith("user-doc-ref", {
    name: "DIU CPC Official",
    description: "Updated club mission.",
    logoUrl: "",
  });
  expect(mockAddToast).toHaveBeenCalledWith("Club profile saved!", "success");
  expect(await screen.findByText("DIU CPC Official")).toBeInTheDocument();
});
