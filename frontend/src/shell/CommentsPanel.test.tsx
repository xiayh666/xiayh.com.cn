import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { CommentsPanel } from "./CommentsPanel";

it("registers inline, posts a comment, and switches threads without mixing articles", async () => {
  const user = userEvent.setup();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  let authenticated = false;
  let posted = false;
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const response = (data: unknown) => ({ ok: true, json: async () => data });
    if (url === "/api/session") return response({ authenticated, username: authenticated ? "Alice" : null, role: authenticated ? "reader" : undefined });
    if (url === "/api/register") {
      authenticated = true;
      return response({ ok: true });
    }
    if (url === "/api/comments/docs/one" && init?.method === "POST") {
      posted = true;
      return response({ ok: true });
    }
    const items = posted && url.endsWith("/one")
      ? [{ id: 1, role: "reader", author: "Alice", body: "<em>Hello</em>", createdAt: "2026-01-01" }] : [];
    return response({ title: url, items, next: null });
  });
  vi.stubGlobal("fetch", fetchMock);
  const panel = (slug: string) => <QueryClientProvider client={client}><CommentsPanel key={slug} slug={slug} /></QueryClientProvider>;
  const { rerender } = render(panel("docs/one"));
  await user.click(await screen.findByText("Log in to comment"));
  await user.click(screen.getByText("Create account"));
  await user.type(screen.getByLabelText("Username"), "Alice");
  await user.type(screen.getByLabelText("Password"), "password123");
  await user.click(screen.getByText("Register"));
  const input = await screen.findByLabelText("Comment");
  expect(screen.getByText("Post comment")).toBeDisabled();
  await user.type(input, "<em>Hello</em>");
  await user.click(screen.getByText("Post comment"));
  await screen.findByText("<em>Hello</em>");
  expect(fetchMock).toHaveBeenCalledWith("/api/comments/docs/one", expect.objectContaining({
    method: "POST", body: JSON.stringify({ body: "<em>Hello</em>" }),
  }));
  rerender(panel("docs/two"));
  await waitFor(() => expect(screen.getByText("No comments yet.")).toBeInTheDocument());
  expect(screen.queryByText("<em>Hello</em>")).toBeNull();
  rerender(panel(""));
  expect(screen.queryByLabelText("Comment")).toBeNull();
});
