import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Pagination } from "../components/Pagination";

describe("Pagination コンポーネント", () => {
  it("totalPages が 1 以下の場合は何も表示しない", () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} onPageChange={() => {}} />
    );
    expect(container.innerHTML).toBe("");
  });

  it("前へボタンが最初のページで無効化される", () => {
    render(
      <Pagination page={1} totalPages={5} onPageChange={() => {}} />
    );
    const prevButton = screen.getByLabelText("前のページ");
    expect(prevButton).toBeDisabled();
  });

  it("次へボタンが最後のページで無効化される", () => {
    render(
      <Pagination page={5} totalPages={5} onPageChange={() => {}} />
    );
    const nextButton = screen.getByLabelText("次のページ");
    expect(nextButton).toBeDisabled();
  });

  it("前へボタンをクリックすると前のページに遷移する", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <Pagination page={3} totalPages={5} onPageChange={onPageChange} />
    );

    await user.click(screen.getByLabelText("前のページ"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("次へボタンをクリックすると次のページに遷移する", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <Pagination page={3} totalPages={5} onPageChange={onPageChange} />
    );

    await user.click(screen.getByLabelText("次のページ"));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it("ページ番号ボタンをクリックすると該当ページに遷移する", async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    render(
      <Pagination page={1} totalPages={5} onPageChange={onPageChange} />
    );

    // desktop page number area
    const nav = screen.getByRole("navigation");
    const buttons = within(nav).getAllByRole("button");
    const page3Button = buttons.find((b) => b.textContent === "3")!;
    await user.click(page3Button);
    expect(onPageChange).toHaveBeenCalledWith(3);
  });

  it("現在のページに aria-current='page' が設定される", () => {
    render(
      <Pagination page={2} totalPages={5} onPageChange={() => {}} />
    );
    const currentButton = screen.getByRole("button", { current: "page" });
    expect(currentButton).toHaveTextContent("2");
  });

  it("ページ数が多い場合に省略記号が表示される", () => {
    render(
      <Pagination page={5} totalPages={10} onPageChange={() => {}} />
    );
    const ellipses = screen.getAllByText("...");
    expect(ellipses.length).toBeGreaterThan(0);
  });

  it("全ページ数が少ない場合は全ページ番号が表示される", () => {
    render(
      <Pagination page={1} totalPages={3} onPageChange={() => {}} />
    );
    const nav = screen.getByRole("navigation");
    const buttons = within(nav).getAllByRole("button");
    // prev + 3 pages + next = 5 buttons
    const pageButtons = buttons.filter(
      (b) => b.getAttribute("aria-label") !== "前のページ" && b.getAttribute("aria-label") !== "次のページ"
    );
    expect(pageButtons).toHaveLength(3);
    expect(pageButtons.map((b) => b.textContent)).toEqual(["1", "2", "3"]);
  });

  it("モバイル用のページ表示がある", () => {
    render(
      <Pagination page={2} totalPages={5} onPageChange={() => {}} />
    );
    expect(screen.getByText("2 / 5")).toBeInTheDocument();
  });
});
