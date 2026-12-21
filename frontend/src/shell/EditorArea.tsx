import { paths } from "../paths";
import { articleSlug } from "./workspaceRoute";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { LoadingDocument } from "../pages/LoadingDocument";
import { Suspense, useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LazyAdminPage, LazyNewArticlePage, LazyNotePage, LazyWelcomePage } from "../pages/lazyRoutes";
import { EditorTabs, type EditorTabModel } from "./EditorTabs";
import { type EditorGroupModel, type EditorLayoutNode, useEditorGroups } from "./useEditorGroups";
import styles from "./AppLayout.module.css";

type EditorActions = ReturnType<typeof useEditorGroups>;

export function EditorArea({ node, groups, focusedGroupId, actions, onBrowse, onHome }: {
  node: EditorLayoutNode;
  groups: Record<string, EditorGroupModel>;
  focusedGroupId: string;
  actions: EditorActions;
  onBrowse: () => void;
  onHome: () => void;
}) {
  return (
    <div className={styles.editorWorkspace}>
      <EditorLayout node={node} groups={groups} focusedGroupId={focusedGroupId} actions={actions} onBrowse={onBrowse} onHome={onHome} />
    </div>
  );
}

function EditorLayout({ node, groups, focusedGroupId, actions, onBrowse, onHome }: {
  node: EditorLayoutNode;
  groups: Record<string, EditorGroupModel>;
  focusedGroupId: string;
  actions: EditorActions;
  onBrowse: () => void;
  onHome: () => void;
}) {
  const navigate = useNavigate();
  if (node.kind === "split") {
    return (
      <div className={`${styles.layoutSplit} ${node.orientation === "horizontal" ? styles.layoutHorizontal : styles.layoutVertical}`}>
        <div className={styles.layoutPane} style={{ flex: `0 0 ${node.ratio}%` }}>
          <EditorLayout node={node.children[0]} groups={groups} focusedGroupId={focusedGroupId} actions={actions} onBrowse={onBrowse} onHome={onHome} />
        </div>
        <SplitResizeHandle orientation={node.orientation} ratio={node.ratio} onResize={(ratio) => actions.resize(node.id, ratio)} />
        <div className={styles.layoutPane}>
          <EditorLayout node={node.children[1]} groups={groups} focusedGroupId={focusedGroupId} actions={actions} onBrowse={onBrowse} onHome={onHome} />
        </div>
      </div>
    );
  }
  const group = groups[node.groupId];
  if (!group) return null;
  const activeTab = group.tabs.find((tab) => tab.id === group.activeId);
  const focused = group.id === focusedGroupId;
  return (
    <section className={styles.editorGroup} aria-label={`Editor group ${group.id}`} data-editor-group={group.id}>
      <EditorTabs
        tabs={group.tabs}
        activeId={group.activeId}
        onActivate={(tabId) => actions.activate(group.id, tabId)}
        onClose={(tabId) => actions.close(group.id, tabId)}
        onCloseOthers={(tabId) => actions.closeOthers(group.id, tabId)}
        onCloseRight={(tabId) => actions.closeRight(group.id, tabId)}
        onCloseAll={() => actions.closeAll(group.id)}
        onKeepOpen={(tabId) => actions.keepOpen(group.id, tabId)}
        onTogglePin={(tabId) => actions.togglePin(group.id, tabId)}
        onSplit={(tabId, direction) => actions.split(group.id, tabId, direction)}
        onMove={(tabId, direction) => actions.move(group.id, tabId, direction)}
      />
      <main className={styles.editorGroupContent} onPointerDown={() => {
        if (!focused && activeTab) {
          actions.activate(group.id, activeTab.id);
          navigate(activeTab.href);
        }
      }}>
        {activeTab ? <EditorContentPlane tabs={group.tabs} tab={activeTab} reportStatus={focused} onBrowse={onBrowse} onHome={onHome} /> : <div className={styles.emptyEditor}>No open editors</div>}
      </main>
    </section>
  );
}

function SplitResizeHandle({ orientation, ratio, onResize }: {
  orientation: "horizontal" | "vertical";
  ratio: number;
  onResize: (ratio: number) => void;
}) {
  const beginResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const container = event.currentTarget.parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const cursor = orientation === "horizontal" ? "col-resize" : "row-resize";
    const size = orientation === "horizontal" ? rect.width : rect.height;
    const minimumPaneSize = orientation === "horizontal" ? 180 : 120;
    beginPointerResize(cursor, (pointerEvent) => {
      const position = orientation === "horizontal" ? pointerEvent.clientX - rect.left : pointerEvent.clientY - rect.top;
      if (size > 0) onResize(clampSplitRatio(position / size * 100, size, minimumPaneSize));
    });
  };

  return (
    <div
      className={`${styles.splitResizeHandle} ${orientation === "horizontal" ? styles.splitResizeHorizontal : styles.splitResizeVertical}`}
      role="separator"
      aria-label="Resize editor groups"
      aria-orientation={orientation === "horizontal" ? "vertical" : "horizontal"}
      aria-valuenow={Math.round(ratio)}
      tabIndex={0}
      onPointerDown={beginResize}
      onDoubleClick={() => onResize(50)}
      onKeyDown={(event) => {
        const decrease = orientation === "horizontal" ? event.key === "ArrowLeft" : event.key === "ArrowUp";
        const increase = orientation === "horizontal" ? event.key === "ArrowRight" : event.key === "ArrowDown";
        if (!decrease && !increase) return;
        event.preventDefault();
        const container = event.currentTarget.parentElement;
        const size = orientation === "horizontal" ? container?.clientWidth ?? 0 : container?.clientHeight ?? 0;
        const minimumPaneSize = orientation === "horizontal" ? 180 : 120;
        onResize(clampSplitRatio(ratio + (increase ? 2 : -2), size, minimumPaneSize));
      }}
    />
  );
}

function clampSplitRatio(ratio: number, containerSize: number, minimumPaneSize: number) {
  if (containerSize <= 0) return Math.min(100, Math.max(0, ratio));
  if (containerSize <= minimumPaneSize * 2) return 50;
  const minimumRatio = minimumPaneSize / containerSize * 100;
  return Math.min(100 - minimumRatio, Math.max(minimumRatio, ratio));
}

function beginPointerResize(cursor: string, onMove: (event: PointerEvent) => void) {
  const previousCursor = document.body.style.cursor;
  const previousUserSelect = document.body.style.userSelect;
  document.body.style.cursor = cursor;
  document.body.style.userSelect = "none";
  const stop = () => {
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    document.body.style.cursor = previousCursor;
    document.body.style.userSelect = previousUserSelect;
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

function NewArticle({ path }: { path?: string }) {
  const session = useQuery({ queryKey: ["session"], queryFn: api.session });
  return session.data?.role === "admin" ? <LazyNewArticlePage initialPath={path} /> : <Link to={paths.login}>Sign in as owner</Link>;
}

function EditorTabContent({ tab, reportStatus, onBrowse, onHome }: {
  tab: EditorTabModel;
  reportStatus: boolean;
  onBrowse: () => void;
  onHome: () => void;
}) {
  let content;
  if (tab.kind === "welcome") content = <LazyWelcomePage workspace onBrowse={onBrowse} onHome={onHome} />;
  else if (tab.kind === "login") content = <LazyAdminPage key={tab.href} view={tab.href === paths.register ? "register" : "login"} />;
  else if (tab.kind === "settings") content = <LazyAdminPage view="settings" />;
  else if (tab.kind === "new-article") content = <NewArticle path={tab.detail} />;
  else if (tab.kind === "missing") content = <div className={styles.emptyEditor}>404 · Page not found. <Link to="/">Home</Link></div>;
  else {
    const slug = articleSlug(tab.href);
    content = <LazyNotePage slug={slug} reportStatus={reportStatus} />;
  }
  return <Suspense fallback={<LoadingDocument pendingPath={tab.detail ?? tab.label} />}>{content}</Suspense>;
}

function EditorContentPlane({ tabs, tab, reportStatus, onBrowse, onHome }: {
  tabs: EditorTabModel[];
  tab: EditorTabModel;
  reportStatus: boolean;
  onBrowse: () => void;
  onHome: () => void;
}) {
  const [displayedTab, setDisplayedTab] = useState(tab);
  const [flip, setFlip] = useState<{ front: EditorTabModel; back: EditorTabModel }>();
  useEffect(() => {
    if (tab.id === displayedTab.id) { setFlip(undefined); return; }
    const shouldFlip = displayedTab.kind === "welcome"
      && tab.kind === "article"
      && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!shouldFlip) {
      setFlip(undefined);
      setDisplayedTab(tab);
      return;
    }
    setFlip({ front: displayedTab, back: tab });
    const timer = window.setTimeout(() => {
      setDisplayedTab(tab);
      setFlip(undefined);
    }, 440);
    return () => window.clearTimeout(timer);
  }, [displayedTab, tab]);

  const waitingForWelcomeFlip = !flip
    && displayedTab.id !== tab.id
    && displayedTab.kind === "welcome"
    && tab.kind === "article"
    && !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const visibleId = flip?.back.id ?? (waitingForWelcomeFlip ? displayedTab.id : tab.id);
  const cachedContent = <div className={styles.editorContentCache}>
      {tabs.map((cachedTab) => (
        <div key={cachedTab.id} className={styles.editorCachedPlane} hidden={cachedTab.id !== visibleId} data-editor-visible={cachedTab.id === visibleId ? "true" : undefined}>
          <EditorTabContent tab={cachedTab} reportStatus={!flip && cachedTab.id === visibleId && reportStatus} onBrowse={onBrowse} onHome={onHome} />
        </div>
      ))}
    </div>;

  if (!flip) return <div className={styles.editorContentStack}>{cachedContent}</div>;
  return (
    <div className={styles.editorContentStack}>
      {cachedContent}
      <div className={styles.editorFlipScene} aria-hidden="true">
        <div className={styles.editorFlipCard}>
          <div className={`${styles.editorFlipFace} ${styles.editorFlipFront}`}>
          <EditorTabContent tab={flip.front} reportStatus={false} onBrowse={onBrowse} onHome={onHome} />
          </div>
          <div className={`${styles.editorFlipFace} ${styles.editorFlipBack}`} data-editor-flip-face="back">
            <EditorTabContent tab={flip.back} reportStatus={false} onBrowse={onBrowse} onHome={onHome} />
          </div>
        </div>
      </div>
    </div>
  );
}
