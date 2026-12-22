import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { collection, doc, getDocs, setDoc, where } from "firebase/firestore";
import { auth, db } from "../lib/firebase";
import Register from "./Register";

jest.mock("../lib/firebase", () => ({
  auth: { currentUser: null },
  db: {},
}));

jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  updateProfile: jest.fn(),
  EmailAuthProvider: { credential: jest.fn() },
  linkWithCredential: jest.fn(),
  updatePassword: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
}));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(() => ({})),
  setDoc: jest.fn(),
  collection: jest.fn(() => ({})),
  query: jest.fn(() => ({})),
  where: jest.fn(() => ({})),
  getDocs: jest.fn(),
}));

jest.mock("../hooks/useToast", () => ({ useToast: () => jest.fn() }));
jest.mock("../components/molecules/NavBar", () => () => null);

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.setItem("theme", "light");
  doc.mockReturnValue({ path: "users/new-student" });
  getDocs.mockResolvedValue({ docs: [] });
  createUserWithEmailAndPassword.mockResolvedValue({
    user: { uid: "new-student", providerData: [] },
  });
  updateProfile.mockResolvedValue(undefined);
  setDoc.mockResolvedValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("creates an email account and saves the student profile", async () => {
  jest.spyOn(window, "alert").mockImplementation(() => {});

  render(
    <MemoryRouter
      initialEntries={["/register"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/register" element={<Register />} />
        <Route path="/home" element={<p>Home page</p>} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.change(screen.getByPlaceholderText("Enter your name"), {
    target: { value: "Test Student" },
  });
  fireEvent.change(screen.getByLabelText("Email Address"), {
    target: { value: "student@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("XXX-XX-XXXX"), {
    target: { value: "123-45-6789" },
  });
  fireEvent.change(screen.getByPlaceholderText("01XXXXXXXXX"), {
    target: { value: "01234567890" },
  });
  fireEvent.change(screen.getAllByRole("combobox")[0], {
    target: { value: "Computer Science and Engineering" },
  });
  fireEvent.change(screen.getByPlaceholderText("Enter your password"), {
    target: { value: "Passw0rd!" },
  });
  fireEvent.change(screen.getByPlaceholderText("Re-enter your password"), {
    target: { value: "Passw0rd!" },
  });
  fireEvent.click(screen.getByRole("button", { name: /complete registration/i }));

  await waitFor(() => {
    expect(setDoc).toHaveBeenCalledWith(
      { path: "users/new-student" },
      expect.objectContaining({
        fullName: "Test Student",
        email: "student@example.com",
        department: "Computer Science and Engineering",
        role: "student",
      })
    );
  });

  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
    auth,
    "student@example.com",
    "Passw0rd!"
  );
  expect(updateProfile).toHaveBeenCalled();
  expect(collection).toHaveBeenCalledWith(db, "users");
  expect(where).toHaveBeenCalledWith("role", "==", "club");
  expect(await screen.findByText("Home page")).toBeInTheDocument();
});
