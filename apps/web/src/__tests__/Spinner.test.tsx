import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Spinner } from "../components/Spinner";

describe("Spinner コンポーネント", () => {
  it("デフォルトサイズでレンダリングされる", () => {
    render(<Spinner />);
    const spinner = screen.getByRole("status");
    expect(spinner).toBeInTheDocument();
    expect(spinner).toHaveClass("h-8", "w-8");
  });

  it("sm サイズでレンダリングされる", () => {
    render(<Spinner size="sm" />);
    const spinner = screen.getByRole("status");
    expect(spinner).toHaveClass("h-4", "w-4");
  });

  it("lg サイズでレンダリングされる", () => {
    render(<Spinner size="lg" />);
    const spinner = screen.getByRole("status");
    expect(spinner).toHaveClass("h-12", "w-12");
  });

  it("カスタム className を適用できる", () => {
    render(<Spinner className="mt-4" />);
    const spinner = screen.getByRole("status");
    const container = spinner.parentElement!;
    expect(container).toHaveClass("mt-4");
  });

  it("aria-label が設定されている", () => {
    render(<Spinner />);
    expect(screen.getByLabelText("Loading")).toBeInTheDocument();
  });
});
