import React from "react";
import { render } from "@testing-library/react";
import App from "./App";

test("opens on the login page", () => {
  const { getByText } = render(<App />);
  expect(getByText("Založit lobby")).toBeDisabled();
  expect(getByText("Připojit se")).toBeDisabled();
});
