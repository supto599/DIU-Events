import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { EmailAuthProvider, linkWithCredential, updateProfile } from "firebase/auth";
import { collection, doc, getDocs, query, setDoc, where } from "firebase/firestore";
import CompleteGoogleProfile from "./CompleteGoogleProfile";

const mockGoogleUser = {
  uid: "google-student-1",
  email: "newuser@diu.edu.bd",
  displayName: "Google Student",
  photoURL: "",
  providerData: [{ providerId: "google.com" }],
};

jest.mock("../lib/firebase", () => ({
  auth: { currentUser: null },
  db: {},
}));
jest.mock("../hooks/useAuth", () => ({
  useAuth: () => ({ user: mockGoogleUser }),
}));
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));
jest.mock("../components/molecules/NavBar", () => () => null);

jest.mock("firebase/auth", () => ({
  EmailAuthProvider: { credential: jest.fn() },
  GoogleAuthProvider: jest.fn(),
  linkWithCredential: jest.fn(),
  reauthenticateWithPopup: jest.fn(),
  updateProfile: jest.fn(),
}));

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(),
  updateDoc: jest.fn(),
  arrayUnion: jest.fn(),
}));

beforeEach(() => {
  collection.mockReturnValue({});
  doc.mockReturnValue({ path: "users/google-student-1" });
  query.mockImplementation((ref) => ref);
  where.mockReturnValue({});
  getDocs.mockResolvedValue({ docs: [] });
  EmailAuthProvider.credential.mockReturnValue({ providerId: "password" });
  linkWithCredential.mockResolvedValue({});
  updateProfile.mockResolvedValue(undefined);
  setDoc.mockResolvedValue(undefined);
});

test("links password and saves one-time Google profile before navigating to home", async () => {
  render(
    <MemoryRouter
      initialEntries={["/complete-profile"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/complete-profile" element={<CompleteGoogleProfile />} />
        <Route path="/home" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.change(screen.getByLabelText(/full name/i), {
    target: { value: "Updated Name" },
  });
  fireEvent.change(screen.getByLabelText(/short bio/i), {
    target: { value: "CSE student interested in AI." },
  });
  fireEvent.change(screen.getByPlaceholderText("Add password"), {
    target: { value: "Passw0rd!" },
  });
  fireEvent.change(screen.getByPlaceholderText("Confirm password"), {
    target: { value: "Passw0rd!" },
  });

  fireEvent.click(screen.getByRole("button", { name: /save & continue/i }));

  await waitFor(() => {
    expect(linkWithCredential).toHaveBeenCalledWith(mockGoogleUser, {
      providerId: "password",
    });
  });

  expect(setDoc).toHaveBeenCalledWith(
    { path: "users/google-student-1" },
    expect.objectContaining({
      fullName: "Updated Name",
      bio: "CSE student interested in AI.",
      role: "student",
    })
  );
  expect(await screen.findByText("Home page")).toBeInTheDocument();
});
