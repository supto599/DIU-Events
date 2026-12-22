import { fireEvent, render, screen } from "@testing-library/react";
import ToastProvider from "./ToastContext";
import { useToast } from "../hooks/useToast";

function ToastTrigger() {
  const addToast = useToast();
  return (
    <button onClick={() => addToast("Saved successfully", "success", 0)}>
      Trigger Toast
    </button>
  );
}

test("renders toast visibly and closes when dismiss button is clicked", () => {
  render(
    <ToastProvider>
      <ToastTrigger />
    </ToastProvider>
  );

  fireEvent.click(screen.getByRole("button", { name: /trigger toast/i }));

  const alertEl = screen.getByRole("alert");
  expect(alertEl).toHaveTextContent("Saved successfully");
  expect(alertEl).not.toHaveClass("translate-x-full");

  fireEvent.click(screen.getByRole("button", { name: "✕" }));
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
