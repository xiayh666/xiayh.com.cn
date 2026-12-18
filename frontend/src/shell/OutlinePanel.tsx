import { ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Hash, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { OutlineHeading } from "./OutlineContext";
import styles from "./AppLayout.module.css";

type OutlineEntry = OutlineHeading & { parent?: string; depth: number; hasChildren: boolean };

function buildEntries(headings: OutlineHeading[]): OutlineEntry[] {
  const stack: OutlineEntry[] = [];
  return headings.map((heading) => {
    while (stack.length && stack[stack.length - 1].level >= heading.level) stack.pop();
    const parent = stack[stack.length - 1];
    if (parent) parent.hasChildren = true;
    const entry: OutlineEntry = { ...heading, parent: parent?.id, depth: stack.length, hasChildren: false };
    stack.push(entry);
    return entry;
  });
}

export function OutlinePanel({ currentSlug, headings, activeHeadingId, onSelect }: {
  currentSlug: string;
  headings: OutlineHeading[];
  activeHeadingId: string;
  onSelect: (id: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const outlineRef = useRef<HTMLElement>(null);
  const entries = useMemo(() => buildEntries(headings), [headings]);
  const query = filter.trim().toLocaleLowerCase();
  const visible = useMemo(() => {
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    if (query) {
      const included = new Set<string>();
      for (const entry of entries) {
        if (!entry.text.toLocaleLowerCase().includes(query)) continue;
        let node: OutlineEntry | undefined = entry;
        while (node) { included.add(node.id); node = node.parent ? byId.get(node.parent) : undefined; }
      }
      return entries.filter((entry) => included.has(entry.id));
    }
    return entries.filter((entry) => {
      let parent = entry.parent;
      while (parent) {
        if (collapsed.has(parent)) return false;
        parent = byId.get(parent)?.parent;
      }
      return true;
    });
  }, [entries, query, collapsed]);

  useEffect(() => {
    if (!activeHeadingId) return;
    const container = outlineRef.current;
    const active = container?.querySelector<HTMLElement>(`[data-heading-id="${CSS.escape(activeHeadingId)}"]`);
    if (!container || !active) return;
    const containerRect = container.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    if (activeRect.top < containerRect.top || activeRect.bottom > containerRect.bottom) active.scrollIntoView({ block: "nearest" });
  }, [activeHeadingId]);

  const toggle = (id: string) => setCollapsed((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  return <div className={styles.sidePanelBody}>
    {headings.length > 0 ? <div className={styles.outlineControls}>
      <label className={`${styles.sideSearchBox} ${styles.outlineSearch}`}><Search /><input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter headings" aria-label="Filter headings" />{filter ? <button type="button" aria-label="Clear heading filter" onClick={() => setFilter("")}><X /></button> : null}</label>
      <button type="button" title="Collapse all sections" aria-label="Collapse all sections" disabled={Boolean(query)} onClick={() => setCollapsed(new Set(entries.filter((entry) => entry.hasChildren).map((entry) => entry.id)))}><ChevronsDownUp /></button>
      <button type="button" title="Expand all sections" aria-label="Expand all sections" disabled={Boolean(query)} onClick={() => setCollapsed(new Set())}><ChevronsUpDown /></button>
    </div> : null}
    <nav ref={outlineRef} className={styles.outlinePanel} aria-label="Document outline">
      {!currentSlug ? <div className={styles.treeMessage}>Open an article to view its outline</div> : null}
      {currentSlug && headings.length === 0 ? <div className={styles.treeMessage}>No headings</div> : null}
      {query && visible.length === 0 ? <div className={styles.treeMessage}>No matching headings</div> : null}
      {visible.map((entry) => <div key={entry.id} className={`${styles.outlineEntry}${entry.id === activeHeadingId ? ` ${styles.outlineRowActive}` : ""}`} style={{ paddingLeft: `${0.5 + entry.depth * 0.85}rem` }}>
        {entry.hasChildren && !query ? <button type="button" className={styles.outlineToggle} aria-label={`${collapsed.has(entry.id) ? "Expand" : "Collapse"} ${entry.text}`} aria-expanded={!collapsed.has(entry.id)} onClick={() => toggle(entry.id)}>{collapsed.has(entry.id) ? <ChevronRight /> : <ChevronDown />}</button> : <span className={styles.outlineTogglePlaceholder} />}
        <button type="button" data-heading-id={entry.id} aria-current={entry.id === activeHeadingId ? "location" : undefined} className={styles.outlineRow} onClick={() => onSelect(entry.id)} title={entry.text}><Hash /><span>{entry.text}</span></button>
      </div>)}
    </nav>
  </div>;
}
