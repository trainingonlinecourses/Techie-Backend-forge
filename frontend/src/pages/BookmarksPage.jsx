import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';

function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

/** Saved lessons ("My list") with their private notes — backed by /api/bookmarks. */
export default function BookmarksPage() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get('/bookmarks')
      .then((res) => {
        if (!cancelled) setItems(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (cancelled) return;
        setError('Could not load your bookmarks. Check your connection and try again.');
        setItems([]);
      });
    return () => { cancelled = true; };
  }, []);

  function flash(msg) {
    setToast(msg);
    window.clearTimeout(flash._t);
    flash._t = window.setTimeout(() => setToast(null), 2000);
  }

  async function remove(item) {
    const msg = item.note
      ? `Remove "${item.title}" and its note?`
      : `Remove "${item.title}" from My list?`;
    if (!window.confirm(msg)) return;
    setBusyId(item.lessonId);
    setError(null);
    try {
      await api.delete(`/bookmarks/${item.lessonId}`);
      setItems((prev) => (prev || []).filter((x) => x.lessonId !== item.lessonId));
      flash('Removed');
    } catch {
      setError('Could not remove the bookmark. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const list = items || [];
    const query = q.trim().toLowerCase();
    if (!query) return list;
    return list.filter((it) =>
      [it.title, it.moduleTitle, it.note].some((v) => (v || '').toLowerCase().includes(query))
    );
  }, [items, q]);

  return (
    <div className="page bookmarks-page">
      <div className="crumbs">
        <Link to="/">Academy</Link> <span className="sep">/</span> <span>My bookmarks</span>
      </div>
      <h1 className="ptitle">🔖 My bookmarks &amp; notes</h1>
      <p className="lede">
        Lessons you saved for later, with your own private notes. Only you can see this list.
      </p>

      {items && items.length > 0 && (
        <div className="bm-toolbar">
          <input
            type="search"
            className="bm-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter by title, module or note text…"
            aria-label="Filter bookmarks"
          />
          <span className="bm-count">
            {filtered.length}/{items.length} saved
          </span>
        </div>
      )}

      {error && <div className="call warn"><p>{error}</p></div>}

      {items === null && <p className="bm-empty">Loading your bookmarks…</p>}

      {items && items.length === 0 && !error && (
        <div className="empty-state">
          <div className="icon">🔖</div>
          <h3>No bookmarks yet</h3>
          <p>
            Open any lesson and press <b>☆ Save to My list</b>. You can also write a private note
            there. Saved lessons appear here.
          </p>
          <Link to="/" className="btn ghost" style={{ marginTop: 16 }}>← Browse the curriculum</Link>
        </div>
      )}

      {items && items.length > 0 && filtered.length === 0 && (
        <p className="bm-empty">No bookmark matches “{q}”.</p>
      )}

      {filtered.length > 0 && (
        <div className="bm-list">
          {filtered.map((item) => (
            <article className="bm-card" key={item.lessonId}>
              <div className="bm-head">
                <div className="bm-info">
                  <div className="bm-mod">{item.moduleTitle || 'Lesson'}</div>
                  <Link to={`/lessons/${item.lessonId}`} className="bm-title">{item.title}</Link>
                  <div className="bm-meta">
                    Lesson {item.order} · ⏱ {item.minutes} min
                    {item.updatedAt ? ` · updated ${formatDate(item.updatedAt)}` : ''}
                  </div>
                </div>
                <div className="bm-actions">
                  <Link to={`/lessons/${item.lessonId}`} className="btn primary small">Open lesson →</Link>
                  <button
                    type="button"
                    className="btn ghost small"
                    onClick={() => remove(item)}
                    disabled={busyId === item.lessonId}
                  >
                    {busyId === item.lessonId ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              </div>
              {item.note
                ? <p className="bm-note">{item.note}</p>
                : <p className="bm-nonote">No note yet — open the lesson and add one.</p>}
            </article>
          ))}
        </div>
      )}

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
