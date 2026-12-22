import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { doc, getDocs, updateDoc } from "firebase/firestore";
import AdminPendingEvents from "./AdminPendingEvents";

jest.mock("../lib/firebase", () => ({ db: {} }));

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(() => ({})),
  query: jest.fn(() => ({})),
  where: jest.fn(() => ({})),
  getDocs: jest.fn(),
  doc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
}));

jest.mock("../components/organisms/AdminNavBar", () => () => null);
const mockAddToast = jest.fn();
jest.mock("../hooks/useToast", () => ({ useToast: () => mockAddToast }));

test("approving an event sets both approval fields", async () => {
  const eventRef = { path: "events/event-1" };
  doc.mockReturnValue(eventRef);
  getDocs.mockResolvedValue({
    docs: [
      {
        id: "event-1",
        data: () => ({
          title: "Campus Fair",
          startingTime: { seconds: 1_800_000_000 },
          endTime: { seconds: 1_800_003_600 },
          approved: false,
          status: "pending",
        }),
      },
    ],
  });
  updateDoc.mockResolvedValue(undefined);

  render(<AdminPendingEvents />);
  fireEvent.click(await screen.findByRole("button", { name: /approve/i }));

  await waitFor(() => {
    expect(updateDoc).toHaveBeenCalledWith(eventRef, {
      status: "approved",
      approved: true,
    });
  });
});
