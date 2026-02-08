import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ConfirmDialog } from "../components/ConfirmDialog";

function renderDialog(props: Partial<Parameters<typeof ConfirmDialog>[0]> = {}) {
  const defaultProps = {
    isOpen: true,
    title: "テストタイトル",
    message: "テストメッセージ",
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
  };
  const merged = { ...defaultProps, ...props };
  const result = render(<ConfirmDialog {...merged} />);
  return { ...result, props: merged };
}

describe("ConfirmDialog コンポーネント", () => {
  it("isOpen=false の場合は何も表示しない", () => {
    const { container } = renderDialog({ isOpen: false });
    expect(container.innerHTML).toBe("");
  });

  it("タイトルとメッセージが表示される", () => {
    renderDialog();
    expect(screen.getByText("テストタイトル")).toBeInTheDocument();
    expect(screen.getByText("テストメッセージ")).toBeInTheDocument();
  });

  it("デフォルトのボタンテキストが表示される", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog");
    const buttons = within(dialog).getAllByRole("button");
    const texts = buttons.map((b) => b.textContent);
    expect(texts).toContain("確認");
    expect(texts).toContain("キャンセル");
  });

  it("カスタムボタンテキストが表示される", () => {
    renderDialog({ confirmText: "削除する", cancelText: "戻る" });
    expect(screen.getByText("削除する")).toBeInTheDocument();
    expect(screen.getByText("戻る")).toBeInTheDocument();
  });

  it("確認ボタンをクリックすると onConfirm が呼ばれる", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    renderDialog({ onConfirm });

    const dialog = screen.getByRole("dialog");
    const confirmButton = within(dialog).getByText("確認");
    await user.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("キャンセルボタンをクリックすると onCancel が呼ばれる", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    renderDialog({ onCancel });

    await user.click(screen.getByText("キャンセル"));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("Escape キーで onCancel が呼ばれる", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    renderDialog({ onCancel });

    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it("role='dialog' と aria 属性が設定されている", () => {
    renderDialog();
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby", "dialog-title");
    expect(dialog).toHaveAttribute("aria-describedby", "dialog-description");
  });

  it("オーバーレイをクリックすると onCancel が呼ばれる", async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    renderDialog({ onCancel });

    const overlay = document.querySelector('[aria-hidden="true"]')!;
    await user.click(overlay);
    expect(onCancel).toHaveBeenCalledOnce();
  });
});
