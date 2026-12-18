import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OutlinePanel } from "./OutlinePanel";

const headings = [
  { id: "intro", text: "Introduction", level: 1 },
  { id: "setup", text: "Setup", level: 2 },
  { id: "linux", text: "Linux", level: 4 },
  { id: "usage", text: "Usage", level: 2 },
  { id: "appendix", text: "Appendix", level: 1 },
];

describe("OutlinePanel", () => {
  // 标题层级不连续时仍按最近的上级折叠，选择标题仍触发导航。
  it("folds sections and navigates headings", () => {
    const select = vi.fn();
    render(<OutlinePanel currentSlug="guide" headings={headings} activeHeadingId="usage" onSelect={select} />);
    const nav = screen.getByRole("navigation", { name: "Document outline" });
    expect(within(nav).getByRole("button", { name: "Usage" })).toHaveAttribute("aria-current", "location");
    fireEvent.click(within(nav).getByRole("button", { name: "Collapse Setup" }));
    expect(within(nav).queryByRole("button", { name: "Linux" })).not.toBeInTheDocument();
    fireEvent.click(within(nav).getByRole("button", { name: "Usage" }));
    expect(select).toHaveBeenCalledWith("usage");
    fireEvent.click(screen.getByRole("button", { name: "Expand all sections" }));
    expect(within(nav).getByRole("button", { name: "Linux" })).toBeInTheDocument();
  });

  // 筛选应显示匹配项及其上级，清除后恢复用户折叠状态。
  it("filters with ancestor context and restores folded state", () => {
    render(<OutlinePanel currentSlug="guide" headings={headings} activeHeadingId="" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Collapse Introduction" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Filter headings" }), { target: { value: "LINUX" } });
    const nav = screen.getByRole("navigation", { name: "Document outline" });
    expect(within(nav).getByRole("button", { name: "Introduction" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Setup" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Linux" })).toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: "Usage" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear heading filter" }));
    expect(within(nav).queryByRole("button", { name: "Setup" })).not.toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Filter headings" }), { target: { value: "missing" } });
    expect(within(nav).getByText("No matching headings")).toBeInTheDocument();
  });
});
