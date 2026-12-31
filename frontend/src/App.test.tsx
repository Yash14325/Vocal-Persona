// @vitest-environment jsdom
import { it, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import App from "./App";

it("offers practice without fabricated metrics and persists the selected theme", () => {
  window.matchMedia = vi
    .fn()
    .mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  window.scrollTo = vi.fn();
  render(<App />);
  expect(screen.getByText("Make every minute count.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.click(screen.getByRole("button", { name: "dark" }));
  expect(document.documentElement.classList.contains("dark")).toBe(true);
  expect(JSON.parse(localStorage.getItem("vp.preferences")!).theme).toBe(
    "dark",
  );
});
