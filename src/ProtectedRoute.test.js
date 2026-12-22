import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";

jest.mock("./hooks/useAuth", () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

function renderProtectedPath(path) {
  return render(
    <MemoryRouter
      initialEntries={[path]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <Routes>
        <Route
          path="/register"
          element={
            <ProtectedRoute forRegister>
              <p>Registration form</p>
            </ProtectedRoute>
          }
        />
        <Route
          path="/private"
          element={
            <ProtectedRoute>
              <p>Private page</p>
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<p>Login page</p>} />
      </Routes>
    </MemoryRouter>
  );
}

test("allows signed-out visitors to open registration", async () => {
  renderProtectedPath("/register");
  expect(await screen.findByText("Registration form")).toBeInTheDocument();
});

test("redirects signed-out visitors from protected pages to login", async () => {
  renderProtectedPath("/private");
  expect(await screen.findByText("Login page")).toBeInTheDocument();
});
