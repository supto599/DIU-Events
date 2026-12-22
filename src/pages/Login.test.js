import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { sendPasswordResetEmail, signInWithPopup } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { auth } from "../lib/firebase";
import Login from "./Login";

jest.mock("../lib/firebase", () => ({ auth: {}, db: {} }));

jest.mock("firebase/auth", () => ({
  signInWithEmailAndPassword: jest.fn(),
  GoogleAuthProvider: jest.fn(),
  signInWithPopup: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  setPersistence: jest.fn(),
  browserLocalPersistence: {},
  browserSessionPersistence: {},
}));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  getDoc: jest.fn(),
  setDoc: jest.fn(),
}));

jest.mock("../hooks/useToast", () => ({ useToast: () => jest.fn() }));
jest.mock("../components/molecules/NavBar", () => () => null);

test("sends a password reset email to the entered address", async () => {
  sendPasswordResetEmail.mockResolvedValue(undefined);

  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Login />
    </MemoryRouter>
  );

  fireEvent.change(screen.getByRole("textbox", { name: /email address/i }), {
    target: { value: "student@example.com" },
  });
  fireEvent.click(screen.getByRole("button", { name: /forgot password/i }));

  await waitFor(() => {
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(
      auth,
      "student@example.com"
    );
  });
});

test("redirects new Google user to one-time profile setup", async () => {
  signInWithPopup.mockResolvedValue({
    user: { uid: "new-google-uid", email: "new@diu.edu.bd" },
  });
  doc.mockReturnValue({ path: "users/new-google-uid" });
  getDoc.mockResolvedValue({ exists: () => false });

  render(
    <MemoryRouter
      initialEntries={["/login"]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/complete-profile" element={<p>One-time setup</p>} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: /sign in with google/i }));

  expect(await screen.findByText("One-time setup")).toBeInTheDocument();
});
