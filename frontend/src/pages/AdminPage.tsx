import { paths } from "../paths";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, LogOut, RefreshCw, Save, Search, Trash2 } from "lucide-react";
import { LayoutSettings } from "../shell/LayoutSettings";
import { AuthForm } from "./AuthForm";
import { useContext, useState } from "react";
import { api, type NoteSummary } from "../api";
import styles from "./AdminPage.module.css";

export function AdminPage({ view = "settings" }: { view?: "login" | "settings" | "register" }) {
  const queryClient = useQueryClient();
  const session = useQuery({ queryKey: ["session"], queryFn: api.session });
  const notes = useQuery({ queryKey: ["notes"], queryFn: api.notes, enabled: session.data?.role === "admin" && view === "login" });
  const [filter, setFilter] = useState("");

  const refreshAdminData = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["notes"] }),
      queryClient.invalidateQueries({ queryKey: ["stats"] }),
    ]);
  };

  const syncMutation = useMutation({ mutationFn: api.sync, onSuccess: refreshAdminData });
  const deleteMutation = useMutation({
    mutationFn: api.deleteNote,
    onSuccess: refreshAdminData,
  });

  if (session.isLoading) return <section className={styles.loadingState}>Checking session…</section>;
  if (view === "settings" || session.data?.role === "reader") return <SettingsView />;
  if (session.data?.role !== "admin") {
    return <section className={styles.loginPage}><AuthForm registerPage={view === "register"} /></section>;
  }

  const filteredNotes = (notes.data?.items ?? []).filter((note) => `${note.title} ${note.path}`.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <section className={styles.adminPage}>
      <div className={styles.manageView}>
        <header className={styles.adminHeader}>
          <h1>Articles <small>{filteredNotes.length}</small></h1>
          <span>{session.data.username}</span>
        </header>
        <div className={styles.manageToolbar}>
          <label>
            <Search />
            <input type="search" aria-label="Filter articles" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter by title or path" />
          </label>
          <button disabled={syncMutation.isPending} onClick={() => syncMutation.mutate()}>
            <RefreshCw className={syncMutation.isPending ? styles.spinning : undefined} /> Sync
          </button>
        </div>
        <div className={styles.noteList}>
          <div className={styles.columns}>
            <span>Article</span><span>Views</span><span>Tags</span><span>Visibility</span><span>Status</span><span>Actions</span>
          </div>
          {filteredNotes.map((note) => (
            <AdminNoteRow key={note.id} note={note} onDelete={() => {
              if (window.confirm(`Delete ${note.path}? This removes the source file.`)) deleteMutation.mutate(note.id);
            }} />
          ))}
          {notes.isLoading ? <p className={styles.emptyMessage}>Loading documents…</p> : null}
          {!notes.isLoading && filteredNotes.length === 0 ? <p className={styles.emptyMessage}>No matching documents.</p> : null}
        </div>
      </div>
    </section>
  );
}

function SettingsView() {
  const layout = useContext(LayoutSettings);
  const client = useQueryClient();
  const { data: session } = useQuery({ queryKey: ["session"], queryFn: api.session });
  const logout = useMutation({
    mutationFn: api.logout,
    onSuccess: () => {
      client.setQueryData(["session"], { authenticated: false, username: null });
      client.removeQueries({ queryKey: ["comments"], type: "inactive" });
    },
  });
  return (
    <section className={styles.settingsPage}>
      <h1>SETTINGS</h1>
      <h2>Account</h2>
      <div className={styles.setting}>
        <div>
          <strong>{session?.username ?? "Guest"}</strong>
          {session?.authenticated && <small>{session.role === "admin" ? "Owner" : "Reader"}</small>}
        </div>
        {session?.authenticated
          ? <button className={styles.headerAction} disabled={logout.isPending} onClick={() => logout.mutate()}><LogOut /> Logout</button>
          : <Link to={paths.login}>Sign in or register</Link>}
      </div>
      {logout.error && <p role="alert">{logout.error.message}</p>}
      <h2>Layout</h2>
      {layout.map(({ label, visible, change }) => (
        <label key={label} className={styles.setting}>
          {label}
          <input type="checkbox" checked={visible} onChange={(event) => change(event.target.checked)} />
        </label>
      ))}
    </section>
  );
}

function AdminNoteRow({ note, onDelete }: { note: NoteSummary; onDelete: () => void }) {
  const queryClient = useQueryClient();
  const [visibility, setVisibility] = useState(note.visibility);
  const [published, setPublished] = useState(note.published);
  const [tags, setTags] = useState((note.tags ?? []).join(", "));
  const mutation = useMutation({ mutationFn: () => Promise.all([api.updateVisibility(note.id, visibility, published), api.setTags(note.id, tags.split(",").map((tag) => tag.trim()).filter(Boolean))]), onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notes"] }) });
  const changed = visibility !== note.visibility || published !== note.published || tags !== (note.tags ?? []).join(", ");
  return <article className={styles.noteRow} data-changed={changed}>
    <div className={styles.noteIdentity}><strong title={note.title || note.path}>{note.title || note.path}</strong>{note.title && note.title !== note.path && <span title={note.path}>{note.path}</span>}</div>
    <span className={styles.viewCount}><Eye />{note.viewCount}</span>
    <input aria-label={`Tags for ${note.title}`} className={styles.tagInput} value={tags} onChange={(event) => setTags(event.target.value)} placeholder="Add tags" />
    <select aria-label={`Visibility for ${note.title}`} value={visibility} onChange={(event) => setVisibility(event.target.value as NoteSummary["visibility"])}><option value="private">private</option><option value="unlisted">unlisted</option><option value="public">public</option></select>
    <label className={styles.rowPublished}><input aria-label={`Published ${note.title}`} type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /><span>{published ? "Published" : "Draft"}</span></label>
    <div className={styles.rowActions}><button title="Save" disabled={mutation.isPending} aria-label={`Save ${note.title}`} onClick={() => mutation.mutate()}>{mutation.isPending ? <RefreshCw className={styles.spinning} /> : <Save />}</button><button title="Delete" aria-label={`Delete ${note.title}`} className={styles.dangerButton} onClick={onDelete}><Trash2 /></button></div>
  </article>;
}
