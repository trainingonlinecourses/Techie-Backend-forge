import React, { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';

const MAX_NOTE = 5000;

/**
 * Bookmark toggle + private note editor for the current lesson.
 * Backed by /api/bookmarks (signed-in users only; guests see nothing).
 */
export default function LessonNotes({ lessonId, onToast }) {
  const { user } = useAuth();
  const [bookmarked, setBookmarked] = useState(false);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  // Load the saved state for the lesson. Cancelled on fast navigation so a
  // slow response for lesson A never overwrites lesson B's note.
  useEffect(() => {
    setStatus('');
    if (!user || !lessonId) {
      setBookmarked(false);
      setNote('');
      setDraft('');
      setOpen(false);
      return;
    }
    let cancelled = false;
    setBookmarked(false);
    setNote('');
    setDraft('');
    api
      .get(`/bookmarks/${lessonId}`)
      .then((res) => {
        if (cancelled) return;
        const bm = !!res.data?.bookmarked;
        const n = res.data?.note || '';
        setBookmarked(bm);
        setNote(n);
        setDraft(n);
        if (n) setOpen(true);
      })
      .catch(() => { /* no bookmark / offline — start blank */ });
    return () => { cancelled = true; };
  }, [user?.id, lessonId]);

  if (!user) return null;

  const dirty = draft !== note;

  async function toggleBookmark() {
    if (busy) return;
    if (bookmarked) {
      if (note && !window.confirm('Remove this bookmark and its note?')) return;
      setBusy(true);
      setStatus('');
      try {
        await api.delete(`/bookmarks/${lessonId}`);
        setBookmarked(false);
        setNote('');
        setDraft('');
        onToast?.('Bookmark removed');
      } catch {
        setStatus('Could not remove. Try again.');
      } finally {
        setBusy(false);
      }
      return;
    }
    setBusy(true);
    setStatus('');
    try {
      const res = await api.put(`/bookmarks/${lessonId}`, { note: draft });
      const n = res.data?.note || '';
      setBookmarked(true);
      setNote(n);
      setDraft(n);
      onToast?.('Saved to My list');
    } catch {
      setStatus('Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function saveNote() {
    if (busy) return;
    setBusy(true);
    setStatus('');
    try {
      const res = await api.put(`/bookmarks/${lessonId}`, { note: draft });
      const n = res.data?.note || '';
      setBookmarked(true);
      setNote(n);
      setDraft(n);
      setStatus('Saved ✓');
      onToast?.('Note saved');
    } catch {
      setStatus('Could not save the note. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="notes-wrap">
      <div className="notes-actions">
        <button
          type="button"
          className={`btn ghost small bookmark-btn ${bookmarked ? 'on' : ''}`}
          onClick={toggleBookmark}
          disabled={busy}
          aria-pressed={bookmarked}
          title={bookmarked ? 'Remove from My bookmarks' : 'Save this lesson to My bookmarks'}
        >
          {bookmarked ? '★ Saved to My list' : '☆ Save to My list'}
        </button>
        <button
          type="button"
          className="btn ghost small"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          📝 {open ? 'Hide my notes' : note ? 'My notes' : 'Add a note'}
        </button>
      </div>

      {open && (
        <div className="notes-card">
          <label htmlFor={`lesson-note-${lessonId}`} className="notes-label">
            Private note for this lesson — only you can see it
          </label>
          <textarea
            id={`lesson-note-${lessonId}`}
            className="notes-input"
            rows={4}
            maxLength={MAX_NOTE}
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setStatus(''); }}
            placeholder="Write what you want to remember — key points, open questions, code to try later…"
          />
          <div className="notes-foot">
            <button
              type="button"
              className="btn primary small"
              onClick={saveNote}
              disabled={busy || (!dirty && bookmarked)}
            >
              {busy ? 'Saving…' : 'Save note'}
            </button>
            {dirty && (
              <button
                type="button"
                className="btn ghost small"
                onClick={() => { setDraft(note); setStatus(''); }}
                disabled={busy}
              >
                Discard changes
              </button>
            )}
            <span className="notes-status" role="status">{status}</span>
            <span className="notes-count">{draft.length}/{MAX_NOTE}</span>
          </div>
        </div>
      )}
    </div>
  );
}
