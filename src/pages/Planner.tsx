import { useMemo, useState } from "react";
import type { FormEvent } from "react";

/* ---------- types ---------- */

export type PlannerConcept = {
  id: string;
  label: string;
  mastery: number; // 0-100
  examWeight: number; // 0-1
};

/** What the student plans. Review sessions are derived from "learn" sessions. */
export type PlannedSession = {
  id: string;
  conceptId: string;
  kind: "learn" | "practice";
  date: string; // YYYY-MM-DD, local time
  start: number; // hour of day, 9.5 = 9:30
  duration: number; // hours
};

type Session = {
  id: string;
  conceptId: string;
  kind: "learn" | "practice" | "review";
  date: string;
  start: number;
  duration: number;
  interval?: number; // days after learning, reviews only
};

type Props = {
  concepts?: PlannerConcept[];
  sessions?: PlannedSession[];
  examName?: string;
  examDate?: Date;
  onAddSession?: (s: PlannedSession) => void;
  onToggleDone?: (id: string, done: boolean) => void;
};

/* ---------- sample data (replace with your API) ---------- */

const SAMPLE_CONCEPTS: PlannerConcept[] = [
  { id: "rm", label: "Relational Model", mastery: 20, examWeight: 0.6 },
  { id: "keys", label: "Keys & Constraints", mastery: 93, examWeight: 0.7 },
  { id: "fd", label: "Functional Dependencies", mastery: 35, examWeight: 0.8 },
  { id: "1nf", label: "First Normal Form", mastery: 71, examWeight: 0.6 },
  { id: "3nf", label: "Third Normal Form", mastery: 71, examWeight: 0.9 },
  { id: "decomp", label: "Decomposition", mastery: 30, examWeight: 0.7 },
  { id: "sql", label: "SQL Queries", mastery: 30, examWeight: 0.9 },
  { id: "acid", label: "Transactions & ACID", mastery: 30, examWeight: 0.8 },
];

const SAMPLE_EXAM_DATE = new Date(2027, 0, 12);

/* ---------- date and time helpers ---------- */

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)); // Monday

const fmtTime = (h: number) => {
  const hh = Math.floor(h);
  const mm = h % 1 ? "30" : "00";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mm} ${hh < 12 ? "am" : "pm"}`;
};
const fmtHour = (h: number) =>
  `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;

/* ---------- planner rules ---------- */

const FIRST_HOUR = 8;
const LAST_HOUR = 20;
const HOUR_PX = 56;
const REVIEW_GAPS = [1, 3, 7]; // days after a learn session
const HIGH_WEIGHT = 0.8; // exam weight that gets the "high weight" ring

function sampleSessions(monday: Date): PlannedSession[] {
  const at = (day: number) => ymd(addDays(monday, day));
  return [
    {
      id: "s1",
      conceptId: "keys",
      kind: "learn",
      date: at(0),
      start: 9,
      duration: 1.5,
    },
    {
      id: "s2",
      conceptId: "sql",
      kind: "practice",
      date: at(0),
      start: 16,
      duration: 1,
    },
    {
      id: "s3",
      conceptId: "1nf",
      kind: "learn",
      date: at(1),
      start: 10,
      duration: 1.5,
    },
    {
      id: "s4",
      conceptId: "rm",
      kind: "learn",
      date: at(2),
      start: 14,
      duration: 1.5,
    },
    {
      id: "s5",
      conceptId: "keys",
      kind: "practice",
      date: at(3),
      start: 11,
      duration: 1,
    },
    {
      id: "s6",
      conceptId: "fd",
      kind: "learn",
      date: at(4),
      start: 10,
      duration: 1.5,
    },
    {
      id: "s7",
      conceptId: "decomp",
      kind: "learn",
      date: at(5),
      start: 11,
      duration: 1.5,
    },
    {
      id: "s8",
      conceptId: "fd",
      kind: "practice",
      date: at(5),
      start: 16,
      duration: 1,
    },
    {
      id: "s9",
      conceptId: "sql",
      kind: "learn",
      date: at(6),
      start: 14,
      duration: 1.5,
    },
  ];
}

/** Adds a 30-minute review 1, 3 and 7 days after every learn session. */
function withReviews(planned: PlannedSession[]): Session[] {
  const out: Session[] = [...planned];
  const taken = (date: string, start: number) =>
    out.some(
      (s) =>
        s.date === date &&
        s.start < start + 0.5 &&
        start < s.start + s.duration,
    );

  planned
    .filter((s) => s.kind === "learn")
    .forEach((s) => {
      REVIEW_GAPS.forEach((gap) => {
        const date = ymd(addDays(parseYmd(s.date), gap));
        let start = 9;
        while (taken(date, start) && start < LAST_HOUR - 0.5) start += 0.5;
        out.push({
          id: `${s.id}:r${gap}`,
          conceptId: s.conceptId,
          kind: "review",
          date,
          start,
          duration: 0.5,
          interval: gap,
        });
      });
    });
  return out;
}

/* ---------- styles ---------- */
/* Uses the app tokens from the base CSS (:root and .dark). */

const styles = `
.sp{color:var(--tx);font-family:inherit;container-type:inline-size}
.sp *{box-sizing:border-box}
.sp-wrap{display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,27%,420px);gap:24px;align-items:start}
.sp-head{grid-column:1/-1;display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}
.sp h1{margin:4px 0 2px;font-size:2.1rem;line-height:1.15}
.sp p{margin:0}
.sp-card{background:var(--card);border:1px solid var(--bd);border-radius:6px;padding:24px}
.sp-lbl{font:11px/1.2 ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--ot);margin:0}
.sp-mu{color:var(--mu);font-size:.85rem}
.sp-btn{font:inherit;font-weight:600;color:var(--tx);background:var(--card);border:1px solid var(--tx);border-radius:6px;padding:9px 14px;cursor:pointer}
.sp-btn.pri{background:var(--ot);border-color:var(--ot);color:var(--on)}
.sp-nav{display:flex;gap:10px;align-items:center;flex-wrap:wrap}

.sp-legend{display:flex;gap:20px;flex-wrap:wrap;margin-bottom:14px}
.sp-legend span{display:flex;align-items:center}
.sp-sw{display:inline-block;width:14px;height:12px;border-radius:3px;margin-right:6px}
.sp-days{display:grid;grid-template-columns:48px repeat(7,minmax(0,1fr))}
.sp-dh{text-align:center;padding-bottom:10px;font-size:.8rem;color:var(--mu)}
.sp-dh b{display:inline-block;min-width:32px;padding:3px 0;margin-top:2px;border-radius:16px;font-size:1.05rem;color:var(--tx)}
.sp-dh.today b{background:var(--ot);color:var(--on)}
.sp-hr{height:${HOUR_PX}px;font-size:.7rem;color:var(--mu);text-align:right;padding-right:8px;position:relative;top:-8px}
.sp-col{position:relative;height:${(LAST_HOUR - FIRST_HOUR) * HOUR_PX}px;border-left:1px solid var(--bd);background-image:repeating-linear-gradient(to bottom,transparent 0 ${HOUR_PX - 1}px,var(--bd) ${HOUR_PX - 1}px ${HOUR_PX}px)}
.sp-col.today{background-color:color-mix(in srgb,var(--or) 7%,var(--card))}

.sp-ev{position:absolute;left:3px;right:3px;padding:3px 6px;border:1px solid transparent;border-radius:5px;font:inherit;font-size:.72rem;line-height:1.25;text-align:left;overflow:hidden;cursor:pointer}
.sp-ev.s{white-space:nowrap;text-overflow:ellipsis}
.sp-ev.learn{background:var(--ot);color:var(--on)}
.sp-ev.review{background:var(--ol);color:var(--ot);border-color:color-mix(in srgb,var(--or) 35%,transparent)}
.sp-ev.practice{background:var(--tx);color:var(--bg)}
.sp-ev.done{background:var(--bd);color:var(--tx);border-color:transparent}
.sp-ev.hi{box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--or);z-index:1}

.sp-side{display:grid;gap:24px}
.sp-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--bd)}
.sp-row:first-of-type{border-top:0}
.sp-trk{height:6px;margin-top:6px;background:var(--bd);border-radius:3px}
.sp-trk i{display:block;height:100%;border-radius:3px;background:var(--or)}
.sp-trk i.ok{background:var(--good)}
.sp-switch{width:46px;height:26px;border:0;border-radius:13px;background:var(--mu);position:relative;padding:0;cursor:pointer;flex:none}
.sp-switch[aria-checked="true"]{background:var(--ot)}
.sp-switch i{position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:var(--card);transition:transform .2s}
.sp-switch[aria-checked="true"] i{transform:translateX(20px)}
.sp-form{display:grid;gap:10px;margin-top:12px}
.sp-form label{display:grid;gap:4px;font-size:.8rem;color:var(--mu)}
.sp-form select{font:inherit;color:var(--tx);background:var(--bg);border:1px solid var(--bd);border-radius:6px;padding:9px 10px}
.sp-two{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sp-err{color:var(--ot);font-size:.85rem}

.sp button:focus-visible,.sp select:focus-visible{outline:2px solid var(--ot);outline-offset:2px}
@container (max-width:1000px){
  .sp-wrap{grid-template-columns:1fr}
  .sp-cal{overflow-x:auto}
  .sp-days{min-width:760px}
}
@media(prefers-reduced-motion:reduce){.sp-switch i{transition:none}}
`;

/* ---------- component ---------- */

export default function Planner({
  concepts = SAMPLE_CONCEPTS,
  sessions,
  examName = "COMP232 final",
  examDate = SAMPLE_EXAM_DATE,
  onAddSession,
  onToggleDone,
}: Props) {
  const today = new Date();
  const todayKey = ymd(today);

  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [planned, setPlanned] = useState<PlannedSession[]>(
    () => sessions ?? sampleSessions(startOfWeek(new Date())),
  );
  const [done, setDone] = useState<Set<string>>(
    () =>
      new Set(
        withReviews(planned)
          .filter((s) => s.date < todayKey)
          .map((s) => s.id),
      ),
  );
  const [exam, setExam] = useState(true);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    conceptId: concepts[0]?.id ?? "",
    kind: "learn" as "learn" | "practice",
    day: 0,
    start: 9,
    duration: 1,
  });

  const byId = useMemo(
    () => new Map(concepts.map((c) => [c.id, c])),
    [concepts],
  );
  const all = useMemo(() => withReviews(planned), [planned]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const hours = Array.from(
    { length: LAST_HOUR - FIRST_HOUR },
    (_, i) => FIRST_HOUR + i,
  );

  const daysLeft = Math.ceil(
    (new Date(
      examDate.getFullYear(),
      examDate.getMonth(),
      examDate.getDate(),
    ).getTime() -
      parseYmd(todayKey).getTime()) /
      86400000,
  );
  const examText =
    daysLeft > 0
      ? `${examName} in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`
      : daysLeft === 0
        ? `${examName} is today`
        : `${examName} has passed`;

  /* review queue: due or overdue first, then what is coming */
  const reviews = all
    .filter((s) => s.kind === "review" && !done.has(s.id))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const queue = [
    ...reviews.filter((s) => s.date <= todayKey),
    ...reviews.filter((s) => s.date > todayKey),
  ].slice(0, 4);

  /* where to spend time: exam mode multiplies the mastery gap by exam weight */
  const focus = [...concepts]
    .map((c) => ({
      c,
      score: ((100 - c.mastery) / 100) * (exam ? c.examWeight : 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const dayName = (key: string) =>
    key === todayKey
      ? "Today"
      : parseYmd(key).toLocaleDateString(undefined, { weekday: "long" });

  const toggleDone = (id: string) => {
    const isDone = done.has(id);
    setDone((prev) => {
      const next = new Set(prev);
      if (isDone) next.delete(id);
      else next.add(id);
      return next;
    });
    onToggleDone?.(id, !isDone);
  };

  const sessionLabel = (s: Session) => {
    const name = byId.get(s.conceptId)?.label ?? s.conceptId;
    if (s.kind === "review") return `Review · ${name} · ${s.interval}d`;
    return `${s.kind === "learn" ? "Learn" : "Practice"} ${name}`;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const date = ymd(days[form.day]);
    const end = form.start + form.duration;
    if (end > LAST_HOUR)
      return setError(`Sessions must end by ${fmtHour(LAST_HOUR)}.`);
    if (
      all.some(
        (s) =>
          s.date === date && s.start < end && form.start < s.start + s.duration,
      )
    )
      return setError("That time overlaps another session.");
    const s: PlannedSession = {
      id: `u${Date.now()}`,
      conceptId: form.conceptId,
      kind: form.kind,
      date,
      start: form.start,
      duration: form.duration,
    };
    setPlanned((p) => [...p, s]);
    onAddSession?.(s);
    setError("");
    setAdding(false);
  };

  const range = `${weekStart.toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="sp">
      <style>{styles}</style>
      <div className="sp-wrap">
        <div className="sp-head">
          <div>
            <p className="sp-lbl">Spaced repetition</p>
            <h1>Study planner</h1>
            <p className="sp-mu">
              {range}. Reviews are scheduled{" "}
              {REVIEW_GAPS.slice(0, -1).join(", ")} and{" "}
              {REVIEW_GAPS[REVIEW_GAPS.length - 1]} days after you learn a
              concept.
            </p>
          </div>
          <div className="sp-nav">
            <button
              className="sp-btn"
              type="button"
              aria-label="Previous week"
              onClick={() => setWeekStart(addDays(weekStart, -7))}
            >
              &lsaquo;
            </button>
            <button
              className="sp-btn"
              type="button"
              onClick={() => setWeekStart(startOfWeek(new Date()))}
            >
              This week
            </button>
            <button
              className="sp-btn"
              type="button"
              aria-label="Next week"
              onClick={() => setWeekStart(addDays(weekStart, 7))}
            >
              &rsaquo;
            </button>
            <button
              className="sp-btn pri"
              type="button"
              aria-expanded={adding}
              onClick={() => setAdding(!adding)}
            >
              Add session
            </button>
          </div>
        </div>

        {/* calendar */}
        <section className="sp-card sp-cal" aria-label="Week calendar">
          <div className="sp-legend sp-mu">
            <span>
              <i className="sp-sw" style={{ background: "var(--ot)" }} />
              Learn
            </span>
            <span>
              <i
                className="sp-sw"
                style={{
                  background: "var(--ol)",
                  outline: "1px solid var(--or)",
                }}
              />
              Review
            </span>
            <span>
              <i className="sp-sw" style={{ background: "var(--tx)" }} />
              Practice
            </span>
            <span>
              <i className="sp-sw" style={{ background: "var(--bd)" }} />
              Done
            </span>
            {exam && (
              <span>
                <i
                  className="sp-sw"
                  style={{
                    background: "var(--card)",
                    boxShadow: "0 0 0 2px var(--card), 0 0 0 4px var(--or)",
                    margin: "0 10px 0 4px",
                  }}
                />
                High exam weight
              </span>
            )}
          </div>

          <div className="sp-days">
            <div />
            {days.map((d) => (
              <div
                key={ymd(d)}
                className={`sp-dh${ymd(d) === todayKey ? " today" : ""}`}
              >
                {d.toLocaleDateString(undefined, { weekday: "short" })}
                <br />
                <b>{d.getDate()}</b>
              </div>
            ))}

            <div>
              {hours.map((h) => (
                <div key={h} className="sp-hr">
                  {fmtHour(h)}
                </div>
              ))}
            </div>

            {days.map((d) => {
              const key = ymd(d);
              return (
                <div
                  key={key}
                  className={`sp-col${key === todayKey ? " today" : ""}`}
                  role="group"
                  aria-label={d.toLocaleDateString(undefined, {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                >
                  {all
                    .filter(
                      (s) =>
                        s.date === key &&
                        s.start >= FIRST_HOUR &&
                        s.start + s.duration <= LAST_HOUR,
                    )
                    .map((s) => {
                      const isDone = done.has(s.id);
                      const heavy =
                        (byId.get(s.conceptId)?.examWeight ?? 0) >= HIGH_WEIGHT;
                      const label = `${isDone ? "Done · " : ""}${sessionLabel(s)}`;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          className={`sp-ev ${s.kind}${isDone ? " done" : ""}${exam && heavy ? " hi" : ""}${s.duration <= 0.5 ? " s" : ""}`}
                          style={{
                            top: (s.start - FIRST_HOUR) * HOUR_PX,
                            height: s.duration * HOUR_PX - 2,
                          }}
                          aria-pressed={isDone}
                          aria-label={`${sessionLabel(s)}, ${fmtTime(s.start)}. ${isDone ? "Done" : "Not done"}. Press to toggle.`}
                          title={`${sessionLabel(s)} · ${fmtTime(s.start)}`}
                          onClick={() => toggleDone(s.id)}
                        >
                          {label}
                        </button>
                      );
                    })}
                </div>
              );
            })}
          </div>
        </section>

        {/* side */}
        <aside className="sp-side">
          {adding && (
            <section className="sp-card" aria-label="Add a session">
              <p className="sp-lbl">Add session</p>
              <form className="sp-form" onSubmit={submit}>
                <label>
                  Concept
                  <select
                    value={form.conceptId}
                    onChange={(e) =>
                      setForm({ ...form, conceptId: e.target.value })
                    }
                  >
                    {concepts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="sp-two">
                  <label>
                    Type
                    <select
                      value={form.kind}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          kind: e.target.value as "learn" | "practice",
                        })
                      }
                    >
                      <option value="learn">Learn</option>
                      <option value="practice">Practice</option>
                    </select>
                  </label>
                  <label>
                    Day
                    <select
                      value={form.day}
                      onChange={(e) =>
                        setForm({ ...form, day: Number(e.target.value) })
                      }
                    >
                      {days.map((d, i) => (
                        <option key={i} value={i}>
                          {d.toLocaleDateString(undefined, {
                            weekday: "short",
                            day: "numeric",
                          })}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Start
                    <select
                      value={form.start}
                      onChange={(e) =>
                        setForm({ ...form, start: Number(e.target.value) })
                      }
                    >
                      {Array.from(
                        { length: (LAST_HOUR - FIRST_HOUR) * 2 },
                        (_, i) => FIRST_HOUR + i / 2,
                      ).map((h) => (
                        <option key={h} value={h}>
                          {fmtTime(h)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Length
                    <select
                      value={form.duration}
                      onChange={(e) =>
                        setForm({ ...form, duration: Number(e.target.value) })
                      }
                    >
                      <option value={0.5}>30 min</option>
                      <option value={1}>1 hr</option>
                      <option value={1.5}>1.5 hr</option>
                      <option value={2}>2 hr</option>
                    </select>
                  </label>
                </div>
                {error && (
                  <p className="sp-err" role="alert">
                    {error}
                  </p>
                )}
                <button className="sp-btn pri" type="submit">
                  Add to plan
                </button>
              </form>
            </section>
          )}

          <section className="sp-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
              }}
            >
              <div>
                <p className="sp-lbl">Exam mode</p>
                <p
                  style={{ marginTop: 6, fontWeight: 700, fontSize: "1.1rem" }}
                >
                  {examText}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={exam}
                aria-label="Exam mode"
                className="sp-switch"
                onClick={() => setExam(!exam)}
              >
                <i />
              </button>
            </div>
            <p className="sp-mu" style={{ marginTop: 10 }}>
              {exam
                ? "Topics with high exam weight and low mastery come first, and their sessions are ringed."
                : "Topics are ranked by mastery alone."}
            </p>
          </section>

          <section className="sp-card" aria-label="Due for review">
            <p className="sp-lbl">Due for review</p>
            {queue.length === 0 && (
              <p className="sp-mu" style={{ marginTop: 10 }}>
                Nothing due. Nice work.
              </p>
            )}
            {queue.map((s) => {
              const isDue = s.date <= todayKey;
              return (
                <div key={s.id} className="sp-row">
                  <div>
                    <b>{byId.get(s.conceptId)?.label}</b>
                    <div className="sp-mu">
                      {s.interval} day{s.interval === 1 ? "" : "s"} after
                      learning. {dayName(s.date)}, {fmtTime(s.start)}
                    </div>
                  </div>
                  {isDue && (
                    <button
                      className="sp-btn pri"
                      type="button"
                      onClick={() => toggleDone(s.id)}
                    >
                      Mark done
                    </button>
                  )}
                </div>
              );
            })}
          </section>

          <section className="sp-card" aria-label="Where to spend time">
            <p className="sp-lbl">Where to spend time</p>
            <p className="sp-mu" style={{ margin: "6px 0 4px" }}>
              {exam
                ? "Ranked by exam weight and mastery gap."
                : "Ranked by lowest mastery."}
            </p>
            {focus.map(({ c }) => (
              <div key={c.id} className="sp-row">
                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <b>{c.label}</b>
                    <span className="sp-mu">
                      {c.mastery}%
                      {exam
                        ? ` · ${Math.round(c.examWeight * 100)}% of exam`
                        : ""}
                    </span>
                  </div>
                  <div className="sp-trk">
                    <i
                      className={c.mastery >= 70 ? "ok" : ""}
                      style={{ width: `${c.mastery}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
