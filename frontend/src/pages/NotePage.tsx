import { useQuery } from "@tanstack/react-query";
import { Edit3 } from "lucide-react";
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { LoadingDocument } from "./LoadingDocument";
import { loadMarkdownEditor } from "./loadMarkdownEditor";
import { loadMarkdownReader } from "./loadMarkdownReader";
import { api } from "../api";
import { useSetEditorStatus } from "../shell/EditorStatusContext";
import { useOutlinePublisher } from "../shell/OutlineContext";
import { ArticleBreadcrumbs, type ArticleHeading } from "./ArticleBreadcrumbs";
import { scrollArticleHeading } from "./articleNavigation";
import styles from "./NotePage.module.css";

const MarkdownReader = lazy(loadMarkdownReader);
export const preloadMarkdownReader = () => { void loadMarkdownReader(); };
const ArticleEditor = lazy(() => import("./ArticleEditor").then((module) => ({ default: module.ArticleEditor })));

const articleScrollPositions = new Map<string, number>();
const scrollPositionKey = (slug: string) => `article-scroll:${slug}`;

function readArticleScrollPosition(slug: string) {
  const memoryPosition = articleScrollPositions.get(slug);
  if (memoryPosition !== undefined) return memoryPosition;
  try {
    const stored = Number(window.sessionStorage?.getItem(scrollPositionKey(slug)));
    return Number.isFinite(stored) && stored > 0 ? stored : 0;
  } catch {
    return 0;
  }
}

function writeArticleScrollPosition(slug: string, position: number) {
  articleScrollPositions.set(slug, position);
  try {
    window.sessionStorage?.setItem(scrollPositionKey(slug), String(position));
  } catch {
    // In-memory restoration remains available when session storage is blocked.
  }
}

export function NotePage({ slug: slugOverride, reportStatus = true }: { slug?: string; reportStatus?: boolean } = {}) {
  const params = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const slug = slugOverride ?? params["*"] ?? "";
  const noteQuery = useQuery({ queryKey: ["note", slug], queryFn: ({ signal }) => api.note(slug, signal), enabled: slug.length > 0 });
  const notesQuery = useQuery({ queryKey: ["notes"], queryFn: api.notes });
  const [headings, setHeadings] = useState<ArticleHeading[]>([]);
  const [activeHeadingId, setActiveHeadingId] = useState("");
  const { setHeadings: publishHeadings, setActiveHeadingId: publishActiveHeading, clear: clearOutline } = useOutlinePublisher();
  const [viewCount, setViewCount] = useState<number>();
  const [renderVersion, setRenderVersion] = useState(0);
  const articleRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const currentSlugRef = useRef(slug);
  const suppressScrollSaveRef = useRef(true);
  const setEditorStatus = useSetEditorStatus();
  const session = useQuery({ queryKey: ["session"], queryFn: api.session });
  const [editing, setEditing] = useState(false);

  const note = noteQuery.data;

  useEffect(() => { void loadMarkdownReader().catch(() => undefined); }, []);
  useEffect(() => {
    if (!reportStatus) return;
    if (editing) clearOutline();
    return () => clearOutline();
  }, [reportStatus, editing, clearOutline]);
  const summary = notesQuery.data?.items.find((item) => item.slug === slug);
  const pendingPath = summary?.path ?? `${slug}.md`;

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const previousSlug = currentSlugRef.current;
    if (previousSlug && previousSlug !== slug && scroller.scrollTop > 0) writeArticleScrollPosition(previousSlug, scroller.scrollTop);
    currentSlugRef.current = slug;
    suppressScrollSaveRef.current = true;
    scroller.scrollTop = 0;
  }, [slug]);

  useEffect(() => {
    if (!note) return;
    setViewCount(note.viewCount);
    const storageKey = `viewed:${note.slug}`;
    let shouldRecord = true;
    try {
      shouldRecord = sessionStorage.getItem(storageKey) !== "1";
      if (shouldRecord) sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage may be unavailable in privacy-restricted contexts.
    }
    if (shouldRecord) {
      void api.recordView(note.slug).then((result) => setViewCount(result.viewCount)).catch(() => undefined);
    }
  }, [note]);

  useEffect(() => {
    if (editing || !note || !articleRef.current || !scrollerRef.current) return;
    const elements = [...articleRef.current.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6")];
    const nextHeadings = elements.map((element, index) => {
      const text = element.textContent?.trim() || `Section ${index + 1}`;
      const suffix = text.toLowerCase().replace(/[^\p{Letter}\p{Number}]+/gu, "-").replace(/^-|-$/g, "") || "heading";
      const id = `section-${index}-${suffix}`;
      element.id = id;
      return { id, text, level: Number(element.tagName.slice(1)) };
    });
    setHeadings(nextHeadings);
    if (reportStatus) publishHeadings(nextHeadings);

    const scroller = scrollerRef.current;
    const content = articleRef.current.textContent ?? "";
    const cjkCount = content.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)?.length ?? 0;
    const wordCount = cjkCount + (content.match(/[\p{Letter}\p{Number}]+/gu)?.filter((word) => !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(word)).length ?? 0);
    const readingMinutes = Math.max(1, Math.ceil(wordCount / 300));
    let frame = 0;
    const updateActiveHeading = () => {
      frame = 0;
      const threshold = scroller.getBoundingClientRect().top + 72;
      let current = nextHeadings[0]?.id ?? "";
      for (const [index, element] of elements.entries()) {
        if (element.getBoundingClientRect().top > threshold) break;
        current = nextHeadings[index]?.id ?? current;
      }
      setActiveHeadingId((value) => value === current ? value : current);
      if (reportStatus) publishActiveHeading(current);
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      const progress = maxScroll > 0 ? Math.round((scroller.scrollTop / maxScroll) * 100) : 100;
      const currentHeading = nextHeadings.find((heading) => heading.id === current)?.text ?? note.title;
      if (reportStatus) {
        setEditorStatus({
          label: currentHeading,
          publishedAt: note.publishedAt,
          viewCount: viewCount ?? note.viewCount,
          progress,
          words: wordCount,
          readingMinutes,
          language: "Markdown",
        });
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateActiveHeading);
    };
    frame = requestAnimationFrame(updateActiveHeading);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      scroller.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [note, renderVersion, reportStatus, setEditorStatus, viewCount, editing, publishHeadings, publishActiveHeading]);

  useEffect(() => {
    if (!reportStatus || !hash || !articleRef.current || !renderVersion) return;
    let anchor: string;
    try { anchor = decodeURIComponent(hash.slice(1)); }
    catch { return; }
    const heading = headings.find(({ id }) => id === anchor || id.replace(/^section-\d+-/, "") === anchor);
    if (heading) scrollArticleHeading(articleRef.current, heading.id);
  }, [hash, reportStatus, renderVersion, headings]);

  const selectHeading = (id: string) => {
    void navigate({ hash: encodeURIComponent(id) });
    if (articleRef.current) scrollArticleHeading(articleRef.current, id);
    setActiveHeadingId(id);
  };

  const handleReaderReady = (readySlug: string) => {
    setRenderVersion((value) => value + 1);
    const target = readArticleScrollPosition(readySlug);
    if (target <= 0 || (reportStatus && hash)) {
      suppressScrollSaveRef.current = false;
      return;
    }
    let attempts = 0;
    const restore = () => {
      const scroller = scrollerRef.current;
      if (currentSlugRef.current !== readySlug || !scroller) return;
      scroller.scrollTop = target;
      attempts += 1;
      if (Math.abs(scroller.scrollTop - target) > 1 && attempts < 60) {
        requestAnimationFrame(restore);
      } else {
        requestAnimationFrame(() => { suppressScrollSaveRef.current = false; });
      }
    };
    requestAnimationFrame(restore);
  };

  const handleArticleNavigation = (event: MouseEvent<HTMLDivElement>) => {
    const target = (event.target as Element).closest<HTMLElement>("button[data-article-href], a[href]");
    const href = target instanceof HTMLAnchorElement ? target.getAttribute("href") : target?.dataset.articleHref;
    if (!href) return;
    event.preventDefault();
    if (href.startsWith("#")) {
      void navigate({ hash: href });
      return;
    }
    const url = new URL(href, window.location.href);
    if (url.origin === window.location.origin) navigate(`${url.pathname}${url.search}${url.hash}`);
    else window.open(url.href, "_blank", "noopener,noreferrer");
  };

  if (noteQuery.isError) return <div className={styles.message}>Note not found.</div>;

  const canEdit = session.data?.role === "admin";
  if (editing && canEdit && note) return (
    <Suspense fallback={<LoadingDocument pendingPath={note.path} />}>
      <ArticleEditor note={note} onCancel={() => setEditing(false)} onSaved={() => undefined} />
    </Suspense>
  );

  const prepareEditor = () => {
    void import("./ArticleEditor").catch(() => undefined);
    void loadMarkdownEditor().catch(() => undefined);
  };
  const editButton = <button type="button" onPointerEnter={prepareEditor} onPointerDown={prepareEditor} onFocus={prepareEditor} onClick={() => { prepareEditor(); setEditing(true); }}><Edit3 /> Edit</button>;

  return (
    <article className={styles.page} aria-busy={!note}>
      <ArticleBreadcrumbs
        path={note?.path ?? pendingPath}
        notes={notesQuery.data?.items ?? []}
        headings={headings}
        activeHeadingId={activeHeadingId}
        onSelectHeading={selectHeading}
        actions={canEdit ? editButton : null}
      />
      {canEdit ? <div className={styles.mobileArticleActions}>{editButton}</div> : null}
      <div
        ref={scrollerRef}
        className={styles.scroller}
        data-article-scroller
        onScroll={(event) => {
          if (!suppressScrollSaveRef.current) writeArticleScrollPosition(slug, event.currentTarget.scrollTop);
        }}
      >
        {note ? (
          <Suspense fallback={<LoadingDocument pendingPath={pendingPath} />}>
            <div key={note.slug} ref={articleRef} className={`${styles.article} ${styles.articleEnter}`} onClick={handleArticleNavigation}>
              <MarkdownReader html={note.html} onReady={() => handleReaderReady(note.slug)} />
            </div>
          </Suspense>
        ) : (
          <LoadingDocument pendingPath={pendingPath} />
        )}
      </div>
    </article>
  );
}

export { scrollArticleHeading } from "./articleNavigation";
