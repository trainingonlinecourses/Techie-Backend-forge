import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext.jsx';
import { useProgress } from '../hooks/useProgress.js';
import Markdown from '../components/Markdown.jsx';
import { buildWhyBlocks } from '../lib/whyBlocks.js';
import Quiz from '../components/Quiz.jsx';
import AudioPlayer from '../components/AudioPlayer.jsx';
import JavaIdeEditor from '../components/JavaIdeEditor.jsx';
import KeyboardShortcuts from '../components/KeyboardShortcuts.jsx';
import { SkeletonLesson } from '../components/Skeleton.jsx';
import { trackManualNavigation, isRecommendedVisit } from '../lib/analytics.js';
import { analyzePrereqs, prereqWarning, setGateOpenFor } from '../lib/prereqs.js';
import { nextUpLesson } from '../lib/nextUp.js';
import CodeWithWhy from '../components/CodeWithWhy.jsx';
import LessonNotes from '../components/LessonNotes.jsx';

export default function LessonPage() {
  const { lessonId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { progress, toggle, ready } = useProgress();
  const [lesson, setLesson] = useState(null);
  const [curriculum, setCurriculum] = useState(null);
  const [error, setError] = useState(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const [activeToc, setActiveToc] = useState(null);
  const [toast, setToast] = useState(null);
  const [gateOpen, setGateOpen] = useState(false); // per-visit "show anyway" override
  const articleRef = useRef(null);

  useEffect(() => {
    setLesson(null);
    setError(null);
    api.get(`/content/lessons/${lessonId}`).then((res) => setLesson(res.data)).catch((e) => {
      const staticMode = !e.response?.data?.message;
      setError(
        staticMode
          ? 'Lesson content is only available when the Spring Boot backend is connected. Deploy it on Railway or run it locally (see the README Deployment section), then refresh.'
          : (e.response?.data?.message || 'Lesson not found')
      );
    });
    api.get('/content/curriculum').then((res) => setCurriculum(res.data)).catch(() => {});
    window.scrollTo(0, 0);
  }, [lessonId]);

  // A/B analytics: a lesson visit that didn't come through a recommendation
  // surface is the control observation. The flag is lesson-scoped and checked
  // non-destructively — StrictMode double-runs this effect in dev.
  useEffect(() => {
    if (!user || !lessonId) return;
    if (isRecommendedVisit(lessonId)) return; // chip/ribbon click already logged this visit
    trackManualNavigation(lessonId);
  }, [lessonId, user?.id]);

  // Reading progress bar + scroll-spy TOC + back-to-top visibility.
  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      setScrollPct(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
      setShowTop(el.scrollTop > 600);
      const headings = articleRef.current?.querySelectorAll('h2, h3');
      if (headings) {
        let current = null;
        for (const h of headings) {
          if (h.getBoundingClientRect().top <= 96) current = h.id || slug(h.textContent);
        }
        setActiveToc(current);
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [lesson]);

  const toc = useMemo(() => {
    if (!lesson) return [];
    const lines = lesson.body.split('\n');
    const out = [];
    for (const line of lines) {
      const m = /^(#{2,3})\s+(.*)/.exec(line);
      if (m) {
        out.push({ level: m[1].length, text: m[2].replace(/[`*]/g, ''), id: slug(m[2]) });
      }
    }
    return out;
  }, [lesson]);

  // Prerequisite analysis: explicit `requires:` tags + curriculum-path context,
  // compared against the learner's completed lessons. Guests get the chips but
  // never a banner (no progress to be ahead/behind of); signed-in learners get
  // warn/gate once progress has actually loaded (progress.ready).
  const analysis = useMemo(() => {
    const l0 = lesson?.lesson;
    if (!l0) return null;
    const modLessons = curriculum?.find((m) => m.module.id === l0.moduleId)?.lessons;
    const ids = Array.isArray(modLessons) ? modLessons.map((x) => x.id) : null;
    return analyzePrereqs(l0, progress, ids);
  }, [lesson, curriculum, progress]);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  useEffect(() => {
    setGateOpen(false); // navigating to another lesson re-arms the gate
    setBannerDismissed(false);
  }, [lessonId]);
  const gateLocked = !!(analysis?.gateLocked && !gateOpen);
  const showBanner = !!user && ready && analysis && !bannerDismissed &&
    (gateLocked || (analysis.severity === 'warn' && analysis.missing.length > 0));

  const nav = useMemo(() => {
    if (!Array.isArray(curriculum) || !lesson) return { prev: null, next: null };
    const all = curriculum.flatMap((m) => m.lessons);
    const idx = all.findIndex((l) => l.id === lesson.lesson.id);
    return { prev: idx > 0 ? all[idx - 1] : null, next: idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null };
  }, [curriculum, lesson]);

  // "Next up" recommendation: the pedagogically next lesson (module-scoped,
  // rolling into the next module's first lesson at module end).
  const nextUp = useMemo(
    () => nextUpLesson(curriculum, lesson?.lesson?.id, progress),
    [curriculum, lesson, progress]
  );

  function flash(msg) {
    setToast(msg);
    window.clearTimeout(flash._t);
    flash._t = window.setTimeout(() => setToast(null), 2000);
  }

  async function onToggle() {
    await toggle(l?.id, completed);
    if (completed) {
      flash('Marked as unread');
    } else {
      // XP matches the backend rule: 10 per lesson, +5 bonus for expert level.
      const level = curriculum?.find((m) => m.module.id === l.moduleId)?.module.level;
      const xp = level === 'expert' ? 15 : 10;
      flash(`✓ Lesson complete · +${xp} XP`);
    }
  }

  async function markAndContinue() {
    if (!completed && user) {
      await toggle(l.id, false);
      flash('✓ Lesson marked complete');
    }
    if (nav.next) navigate(`/lessons/${nav.next.id}`);
  }

  if (error) return (
    <div className="page lesson">
      <div className="call warn" style={{ marginTop: 40 }}>
        <div className="ct">⚠ Lesson unavailable</div>
        <p>{error}</p>
      </div>
    </div>
  );
  if (!lesson) return (
    <div className="page lesson">
      <SkeletonLesson />
    </div>
  );

  const l = lesson.lesson;
  const completed = !!progress[l.id];
  const prereqDone = (id) => !!progress[id];

  return (
    <div className="page lesson">
      <div className="readbar" style={{ width: `${scrollPct}%` }} />
      <div className="crumbs">
        <Link to="/">Academy</Link> <span className="sep">/</span>
        <Link to={`/modules/${l.moduleId}`}>{l.moduleTitle}</Link> <span className="sep">/</span>
        <span>{l.title}</span>
      </div>

      <div className="pagehead">
        {l.capstone && <div className="capbadge">CAPSTONE PROJECT</div>}
        <div className="meta-chips">
          {l.version && <span className="chip ver">{l.version}</span>}
          <span className="chip amber">LESSON {l.order}</span>
          <span className="chip blue">⏱ {l.minutes} min</span>
          {l.topics.slice(0, 5).map((t) => (
            <span key={t} className="chip">{t}</span>
          ))}
        </div>
        <h1 className="ptitle">{l.title}</h1>
        <p className="lede">{l.summary}</p>

        {l.prereqs?.length > 0 && (
          <div className="prereq-row" data-testid="prereq-row">
            <span className="prereq-label">Builds on</span>
            {l.prereqs.map((p) => (
              <Link
                key={p.id}
                to={`/lessons/${p.id}`}
                className={`prereq-chip ${user && prereqDone(p.id) ? 'done' : ''}`}
                title={p.moduleTitle ? `${p.moduleTitle} · lesson ${p.order}` : p.title}
              >
                {user && prereqDone(p.id) ? '✓ ' : ''}{p.title}
              </Link>
            ))}
          </div>
        )}

        <AudioPlayer body={lesson.body} title={l.title} />
        <div className="head-actions">
          {user ? (
            <>
              <button className={`btn ${completed ? 'donebtn' : 'primary'}`} onClick={onToggle}>
                {completed ? '✓ Completed — mark as unread' : 'Mark lesson complete'}
              </button>
              {nav.next && (
                <button className="btn ghost" onClick={markAndContinue}>
                  {completed ? 'Next lesson →' : 'Mark complete & continue →'}
                </button>
              )}
            </>
          ) : (
            <Link to="/login" className="btn primary">Sign in to track progress</Link>
          )}
        </div>
      </div>

      <LessonNotes lessonId={lessonId} onToast={flash} />

      {showBanner && (
        <div className={`prereq-banner ${gateLocked ? 'gate' : 'warn'}`} role="alert" data-testid="prereq-banner">
          <div className="pb-icon">{gateLocked ? '🔒' : '⚠️'}</div>
          <div className="pb-text">
            <div className="pb-title">{gateLocked ? 'Slow down — you’re skipping ahead' : 'Heads up — prerequisites pending'}</div>
            <p>{prereqWarning(analysis)}</p>
            <div className="pb-missing">
              {analysis.missing.slice(0, 3).map((p) => (
                <Link key={p.id} to={`/lessons/${p.id}`} className="pb-link">{p.title} →</Link>
              ))}
            </div>
          </div>
          <div className="pb-actions">
            {analysis.missing[0] && (
              <Link to={`/lessons/${analysis.missing[0].id}`} className="btn primary">
                Start with “{analysis.missing[0].title}”
              </Link>
            )}
            {gateLocked ? (
              <button
                className="btn ghost"
                onClick={() => {
                  setGateOpenFor(l.id, true);
                  setGateOpen(true);
                }}
              >
                Show this lesson anyway
              </button>
            ) : (
              <button className="btn ghost" onClick={() => setBannerDismissed(true)}>
                Continue anyway
              </button>
            )}
          </div>
        </div>
      )}
      {analysis?.severity === 'gate' && gateOpen && (
        <div className="prereq-banner warn slim" role="status">
          <div className="pb-icon">👀</div>
          <div className="pb-text"><p>Viewing ahead-of-track content for this visit — prerequisites still show as pending.</p></div>
        </div>
      )}

      <div className="lesson-layout">
        <article className={`lesson-body ${gateLocked ? 'prereq-locked' : ''}`} ref={articleRef}>
          <LessonBody body={lesson.body} />

          {/* Interactive Quiz */}
          <div className="lesson-quiz-section">
            <Quiz lessonId={lessonId} onComplete={(result) => {
              if (result.passed) {
                flash('🎉 Quiz passed! Great job!');
              }
            }} />
          </div>

          {/* Practice Code Editor */}
          <div className="lesson-code-section">
            <div className="code-section-header">
              <h3>💻 Practice Code</h3>
              <span className="code-section-badge">Interactive</span>
            </div>
            <p className="code-description">Try writing code to reinforce what you learned. Edit the example below and click Run (or press Ctrl+Enter):</p>
            <JavaIdeEditor
              initialCode={extractCodeExample(lesson.body)}
            />
          </div>

          <div className="docsbox">
            <div className="db-title">⚑ OFFICIAL DOCUMENTATION</div>
            <p>Read the authoritative reference for this lesson:</p>
            <ul>
              {lesson.docs.map((d) => (
                <li key={d}>
                  <a href={d} target="_blank" rel="noreferrer">
                    {d.replace(/^https?:\/\//, '').replace(/\/$/, '')} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {user && (
            <div className="lesson-complete-cta">
              {nav.next ? (
                <button className="btn primary" onClick={markAndContinue}>
                  {completed ? `Continue to next lesson →` : `Mark complete & continue →`}
                </button>
              ) : (
                <div className="call ok">
                  <div className="ct">🏁 You finished the curriculum!</div>
                  <p>That was the last lesson. Review any module from the sidebar or ask the AI tutor about anything you missed.</p>
                </div>
              )}
            </div>
          )}

          {nextUp && (
            <Link to={`/lessons/${nextUp.id}`} className="nextup-card" data-testid="nextup">
              <span className="nu-eyebrow">
                {nextUp.wrapped ? `NEXT UP · ${nextUp.moduleTitle}` : 'NEXT UP'}
              </span>
              <span className="nu-title">{nextUp.title}</span>
              <span className="nu-meta">
                Lesson {nextUp.order} · ⏱ {nextUp.minutes} min
                {nextUp.completed ? ' · ✓ already completed' : ''}
              </span>
              <span className="nu-go">{nextUp.completed ? 'Review' : 'Continue'} →</span>
            </Link>
          )}

          <div className="pn">
            {nav.prev ? (
              <Link to={`/lessons/${nav.prev.id}`} className="prev">
                <span className="dir">← PREVIOUS</span>
                <span className="nm">{nav.prev.title}</span>
              </Link>
            ) : <span />}
            {nav.next ? (
              <Link to={`/lessons/${nav.next.id}`} className="next">
                <span className="dir">NEXT →</span>
                <span className="nm">{nav.next.title}</span>
              </Link>
            ) : null}
          </div>
        </article>

        {toc.length > 0 && (
          <aside className="toc">
            <div className="toc-title">ON THIS PAGE</div>
            {toc.map((h) => (
              <a
                key={h.id}
                href={`#${h.id}`}
                className={activeToc === h.id ? 'active' : ''}
                style={{ paddingLeft: h.level === 3 ? 24 : 12 }}
              >
                {h.text}
              </a>
            ))}
          </aside>
        )}
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
      <KeyboardShortcuts prevLesson={nav.prev} nextLesson={nav.next} />
      {showTop && (
        <button className="totop" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top">↑</button>
      )}
    </div>
  );
}

function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
}

/**
 * Renders the lesson markdown as why-blocks: each fenced code block becomes
 * a CodeWithWhy unit carrying its "What this code shows" walkthrough behind
 * a Show/Hide toggle; everything else renders as ordinary markdown.
 */
function LessonBody({ body }) {
  const items = React.useMemo(() => buildWhyBlocks(body || ''), [body]);
  return (
    <>
      {items.map((item, i) =>
        item.type === 'code' ? (
          <CodeWithWhy key={`c${i}`} code={item.code} lang={item.lang} explanation={item.explanation} />
        ) : (
          <Markdown key={`m${i}`}>{item.markdown}</Markdown>
        ),
      )}
    </>
  );
}

function extractCodeExample(body) {
  // Extract ALL Java code blocks from the lesson body
  const codeBlockRegex = /```java\n([\s\S]*?)```/g;
  const blocks = [];
  let match;
  while ((match = codeBlockRegex.exec(body)) !== null) {
    if (match[1] && match[1].trim().length > 20) {
      blocks.push(match[1].trim());
    }
  }

  if (blocks.length > 0) {
    // Pick the block with the most println/executable lines — most interactive
    let best = blocks[0];
    let bestScore = -1;
    for (const block of blocks) {
      const lines = block.split('\n').length;
      const printCount = (block.match(/System\.out\.print/g) || []).length;
      const hasMain = block.includes('public static void main') ? 5 : 0;
      const score = lines * 2 + printCount * 3 + hasMain;
      if (score > bestScore) {
        bestScore = score;
        best = block;
      }
    }
    return best;
  }

  // Fallback based on module keywords in the body
  const lowerBody = body.toLowerCase();
  if (lowerBody.includes('array') || lowerBody.includes('indexed')) {
    return `public class ArraysDemo {
    public static void main(String[] args) {
        String[] languages = {"Java", "Python", "JavaScript", "Go", "Rust"};
        System.out.println("We have " + languages.length + " languages:");
        for (int i = 0; i < languages.length; i++) {
            System.out.println("  " + (i + 1) + ". " + languages[i]);
        }
    }
}`;
  }
  if (lowerBody.includes('loop') || lowerBody.includes('iteration')) {
    return `public class LoopDemo {
    public static void main(String[] args) {
        System.out.println("Counting with for loop:");
        for (int i = 1; i <= 10; i++) {
            System.out.println("  " + i + " x 5 = " + (i * 5));
        }
        System.out.println("\nWhile loop — summing 1 to 100:");
        int sum = 0, n = 1;
        while (n <= 100) { sum += n; n++; }
        System.out.println("Sum = " + sum);
    }
}`;
  }
  if (lowerBody.includes('string')) {
    return `public class StringDemo {
    public static void main(String[] args) {
        String name = "BackendForge Academy";
        System.out.println("Length: " + name.length());
        System.out.println("Uppercase: " + name.toUpperCase());
        System.out.println("Contains 'Forge': " + name.contains("Forge"));
        System.out.println("Replace: " + name.replace("Backend", "Front"));
        System.out.println("Substring(0,6): " + name.substring(0, 6));
    }
}`;
  }
  if (lowerBody.includes('class') || lowerBody.includes('object') || lowerBody.includes('oop')) {
    return `class Animal {
    String name;
    int age;
    Animal(String name, int age) { this.name = name; this.age = age; }
    void speak() { System.out.println(name + " says hello!"); }
}

class Dog extends Animal {
    Dog(String name, int age) { super(name, age); }
    @Override
    void speak() { System.out.println(name + " barks!"); }
}

public class OopDemo {
    public static void main(String[] args) {
        Animal cat = new Animal("Whiskers", 3);
        Dog rex = new Dog("Rex", 5);
        cat.speak();  // Whiskers says hello!
        rex.speak();  // Rex barks!
        System.out.println(cat instanceof Animal);  // true
    }
}`;
  }
  if (lowerBody.includes('exception') || lowerBody.includes('try') || lowerBody.includes('catch')) {
    return `public class ExceptionDemo {
    public static void main(String[] args) {
        try {
            int result = divide(10, 0);
            System.out.println("Result: " + result);
        } catch (ArithmeticException e) {
            System.out.println("Error: " + e.getMessage());
        }
        try {
            int[] arr = {1, 2, 3};
            System.out.println(arr[10]);
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("Array index out of bounds!");
        }
        System.out.println("Program continues after exceptions.");
    }
    static int divide(int a, int b) {
        if (b == 0) throw new ArithmeticException("Cannot divide by zero");
        return a / b;
    }
}`;
  }
  if (lowerBody.includes('stream') || lowerBody.includes('lambda')) {
    return `import java.util.*;
import java.util.stream.*;

public class StreamDemo {
    public static void main(String[] args) {
        List<String> names = Arrays.asList("Alice", "Bob", "Charlie", "Diana");
        List<String> result = names.stream()
            .filter(n -> n.length() > 3)
            .map(String::toUpperCase)
            .sorted()
            .collect(Collectors.toList());
        System.out.println("Long names (sorted, uppercase): " + result);

        int sum = IntStream.rangeClosed(1, 100).sum();
        System.out.println("Sum 1-100: " + sum);
    }
}`;
  }
  if (lowerBody.includes('map') || lowerBody.includes('hash')) {
    return `import java.util.*;

public class MapDemo {
    public static void main(String[] args) {
        Map<String, Integer> scores = new HashMap<>();
        scores.put("Alice", 95);
        scores.put("Bob", 87);
        scores.put("Charlie", 92);
        System.out.println("Alice's score: " + scores.get("Alice"));
        System.out.println("All scores: " + scores);
        scores.putIfAbsent("Diana", 88);
        scores.computeIfPresent("Bob", (k, v) -> v + 5);
        System.out.println("After updates: " + scores);
    }
}`;
  }
  if (lowerBody.includes('collection') || lowerBody.includes('list') || lowerBody.includes('set')) {
    return `import java.util.*;

public class CollectionDemo {
    public static void main(String[] args) {
        List<String> list = new ArrayList<>(Arrays.asList("Java", "Python", "Go"));
        list.add("Rust");
        System.out.println("List: " + list);

        Set<Integer> set = new HashSet<>(Set.of(1, 2, 3, 3, 4));
        System.out.println("Set (no duplicates): " + set);

        Collections.sort(list);
        System.out.println("Sorted: " + list);
    }
}`;
  }
  // Ultimate fallback — still useful code, not Hello World
  return `public class Playground {
    public static void main(String[] args) {
        // --- Try editing this code! ---
        String topic = "Java Programming";
        int year = 2025;
        double pi = 3.14159;
        boolean learning = true;

        System.out.println("Topic: " + topic);
        System.out.println("Year: " + year);
        System.out.println("Pi to 2 decimals: " + String.format("%.2f", pi));
        System.out.println("Still learning? " + learning);

        System.out.println("\n--- Try: arrays, loops, classes, streams! ---");
    }
}`;
}
