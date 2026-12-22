import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { collection, getDocs } from "firebase/firestore";
import UpcommingEvents from "./UpcommingEvents";

jest.mock("../../lib/firebase", () => ({ db: {} }));

jest.mock("firebase/firestore", () => ({
  collection: jest.fn(() => ({})),
  query: jest.fn((ref) => ref),
  where: jest.fn(() => ({})),
  getDocs: jest.fn(),
}));

const futureDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
const makeTimestamp = (date) => ({
  toDate: () => date,
  toMillis: () => date.getTime(),
});

test("shows only approved future events with a valid date", async () => {
  getDocs.mockResolvedValue({
    docs: [
      {
        id: "approved",
        data: () => ({
          title: "Approved Event",
          approved: true,
          startingTime: makeTimestamp(futureDate),
        }),
      },
      {
        id: "pending",
        data: () => ({
          title: "Pending Event",
          approved: false,
          status: "pending",
          startingTime: makeTimestamp(futureDate),
        }),
      },
    ],
  });

  render(
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <UpcommingEvents />
    </MemoryRouter>
  );

  expect(await screen.findByText("Approved Event")).toBeInTheDocument();
  expect(screen.queryByText("Pending Event")).not.toBeInTheDocument();
  expect(screen.getByText(futureDate.toLocaleDateString())).toBeInTheDocument();
  expect(screen.queryByText("Invalid Date")).not.toBeInTheDocument();
  expect(collection).toHaveBeenCalledWith({}, "events");
});
