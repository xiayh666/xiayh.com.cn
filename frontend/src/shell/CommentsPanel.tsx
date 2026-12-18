import { useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api";
import { AuthForm } from "../pages/AuthForm";
import styles from "./CommentsPanel.module.css";

export function CommentsPanel({ slug }: { slug: string }) {
  const client = useQueryClient();
  const session = useQuery({ queryKey: ["session"], queryFn: api.session });
  const [body, setBody] = useState("");
  const [login, setLogin] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const queryKey = ["comments", slug, session.data?.role ?? "guest"];
  const thread = useInfiniteQuery({
    queryKey,
    enabled: !!slug && !!session.data,
    queryFn: ({ pageParam }) => api.comments(slug, pageParam),
    initialPageParam: null as number | null,
    getNextPageParam: (page) => page.next,
  });
  const post = useMutation({
    mutationFn: () => api.comment(slug, body.trim()),
    onSuccess: async () => {
      setBody("");
      await client.invalidateQueries({ queryKey: ["comments", slug] });
      if (list.current) list.current.scrollTop = 0;
    },
    onError: () => client.invalidateQueries({ queryKey: ["session"] }),
  });

  if (!slug) return <p className={styles.message}>Open an article to see comments.</p>;
  const first = thread.data?.pages[0];
  return (
    <section className={styles.panel}>
      <strong>{first?.title ?? slug}</strong>
      <div ref={list} className={styles.list}>
        {(session.isLoading || thread.isLoading) && <p>Loading comments…</p>}
        {first?.items.length === 0 && <p>No comments yet.</p>}
        {thread.data?.pages.flatMap((page) => page.items).map((item) => (
          <article key={item.id}>
            <strong>{item.author}{item.role === "admin" && <small> · Owner</small>}</strong>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleString()}</time>
            <p>{item.body}</p>
          </article>
        ))}
        {(thread.error || session.error) && <p role="alert">{(thread.error ?? session.error)?.message}</p>}
        {thread.hasNextPage && <button disabled={thread.isFetching} onClick={() => thread.fetchNextPage()}>Older comments</button>}
      </div>
      {first && (session.data?.authenticated ? (
        <form className={styles.composer} onSubmit={(event) => {
          event.preventDefault();
          if (body.trim() && !post.isPending) post.mutate();
        }}>
          <textarea required aria-label="Comment" placeholder="Write a comment…" maxLength={2000} disabled={post.isPending}
            value={body} onChange={(event) => setBody(event.target.value)} />
          {post.error && <span role="alert">{post.error.message}</span>}
          <button disabled={!body.trim() || post.isPending}>{post.isPending ? "Posting…" : "Post comment"}</button>
        </form>
      ) : login ? <AuthForm /> : <button onClick={() => setLogin(true)}>Log in to comment</button>)}
    </section>
  );
}
