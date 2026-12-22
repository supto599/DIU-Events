import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  createUserWithEmailAndPassword,
  inMemoryPersistence,
  setPersistence,
} from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth } from "../lib/firebase";
import AdminAddClub from "./AdminAddClub";

jest.mock("firebase/app", () => ({
  initializeApp: jest.fn(() => ({ name: "club-account-app" })),
}));

jest.mock("../lib/firebase", () => ({
  auth: { app: { options: { projectId: "test-project" } } },
  db: {},
}));

jest.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: jest.fn(),
  getAuth: jest.fn(() => ({ name: "secondary-auth" })),
  inMemoryPersistence: { type: "memory" },
  setPersistence: jest.fn(),
}));

jest.mock("firebase/firestore", () => ({
  doc: jest.fn(),
  serverTimestamp: jest.fn(() => "server-time"),
  setDoc: jest.fn(),
}));

jest.mock("../components/organisms/AdminNavBar", () => () => null);

test("creates a club with secondary auth, preserving the admin auth instance", async () => {
  setPersistence.mockResolvedValue(undefined);
  createUserWithEmailAndPassword.mockResolvedValue({
    user: { uid: "club-user" },
  });
  doc.mockReturnValue({ path: "users/club-user" });
  setDoc.mockResolvedValue(undefined);

  render(<AdminAddClub />);

  fireEvent.change(screen.getByPlaceholderText("Club Name"), {
    target: { value: "Chess Club" },
  });
  fireEvent.change(screen.getByPlaceholderText("Email"), {
    target: { value: "chess@example.com" },
  });
  fireEvent.change(screen.getByPlaceholderText("Password"), {
    target: { value: "Passw0rd!" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add Club" }));

  await waitFor(() => {
    expect(setDoc).toHaveBeenCalledWith(
      { path: "users/club-user" },
      expect.objectContaining({ name: "Chess Club", role: "club" })
    );
  });

  const secondaryAuth = setPersistence.mock.calls[0][0];
  expect(setPersistence).toHaveBeenCalledWith(
    secondaryAuth,
    inMemoryPersistence
  );
  expect(createUserWithEmailAndPassword).toHaveBeenCalledWith(
    secondaryAuth,
    "chess@example.com",
    "Passw0rd!"
  );
  expect(secondaryAuth).not.toBe(auth);
  expect(createUserWithEmailAndPassword).not.toHaveBeenCalledWith(
    auth,
    expect.anything(),
    expect.anything()
  );
});
