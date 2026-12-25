'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CompanyLogo, { resolveCompanyDomain } from '../components/CompanyLogo';
import { formatMoney } from '../utils/formatters';
import { CC_NOTE_PREFIX, stripCreditCardPrefix } from '../utils/analytics';

function getEventDateForMonth(day, year, monthIndex0) {
  const maxDay = new Date(year, monthIndex0 + 1, 0).getDate();
  return new Date(year, monthIndex0, Math.min(day, maxDay));
}

export default function Calendar({
  events,
  expenseCategories = [],
  currency,
  onAddEvent,
  onUpdateEvent,
  onDeleteEvent,
}) {
  const now = useMemo(() => new Date(), []);
  const today = useMemo(
    () => new Date(now.getFullYear(), now.getMonth(), now.getDate()),
    [now]
  );

  const [view, setView] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );
  const [byAmt, setByAmt] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const defaultCatId =
    expenseCategories.find((c) => c.name.toLowerCase() === 'bills')?.id ||
    expenseCategories[0]?.id ||
    '';

  const [name, setName] = useState('');
  const [tag, setTag] = useState('AUTO');
  const [categoryId, setCategoryId] = useState('');
  const [day, setDay] = useState('5');
  const [amt, setAmt] = useState('');
  const [notes, setNotes] = useState('');
  const [isCreditCard, setIsCreditCard] = useState(false);
  const [color, setColor] = useState('#05705a');
  const [formErr, setFormErr] = useState('');
  const [saving, setSaving] = useState(false);

  const calRef = useRef(null);
  const headRef = useRef(null);
  const gridRef = useRef(null);
  const turningRef = useRef(null);
  const dragStartYRef = useRef(null);
  const dragMovedRef = useRef(false);

  const year = view.getFullYear();
  const month = view.getMonth();
  const lead = (view.getDay() + 6) % 7;
  const cells = Math.ceil((lead + new Date(year, month + 1, 0).getDate()) / 7) * 7;

  const calendarCells = useMemo(() => {
    const viewYM = `${year}-${String(month + 1).padStart(2, '0')}`;
    const list = [];
    for (let i = 0; i < cells; i++) {
      const d = new Date(year, month, i - lead + 1);
      const inM = d.getMonth() === month;
      const isT = +d === +today;
      const ev = inM
        ? events.filter(
            (e) =>
              (e.tag !== '1X' || !e.eventMonth || e.eventMonth === viewYM) &&
              +getEventDateForMonth(e.day, year, month) === +d
          )
        : [];
      list.push({ d, inM, isT, ev, key: `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}-${i}` });
    }
    return list;
  }, [cells, year, month, lead, today, events]);

  const ty = today.getFullYear();
  const tm = today.getMonth();
  const currentYM = `${ty}-${String(tm + 1).padStart(2, '0')}`;

  const stillToInvest = useMemo(() => {
    return events
      .filter(
        (e) =>
          (e.tag !== '1X' || !e.eventMonth || e.eventMonth === currentYM) &&
          getEventDateForMonth(e.day, ty, tm) > today
      )
      .reduce((acc, e) => acc + Number(e.amt || 0), 0);
  }, [events, ty, tm, today, currentYM]);

  const upcomingList = useMemo(() => {
    return events
      .map((e) => {
        if (e.tag === '1X' && e.eventMonth) {
          const ey = Number(e.eventMonth.slice(0, 4));
          const em = Number(e.eventMonth.slice(5, 7)) - 1;
          const d = getEventDateForMonth(e.day, ey, em);
          return d > today ? { ...e, d } : null;
        }
        let d = getEventDateForMonth(e.day, ty, tm);
        if (d <= today) d = getEventDateForMonth(e.day, ty, tm + 1);
        return { ...e, d };
      })
      .filter(Boolean)
      .sort((a, b) => (byAmt ? b.amt - a.amt : a.d - b.d));
  }, [events, ty, tm, today, byAmt]);

  const pastList = useMemo(() => {
    return events
      .map((e) => {
        if (e.tag === '1X' && e.eventMonth) {
          const ey = Number(e.eventMonth.slice(0, 4));
          const em = Number(e.eventMonth.slice(5, 7)) - 1;
          const d = getEventDateForMonth(e.day, ey, em);
          return d <= today ? { ...e, d } : null;
        }
        const d = getEventDateForMonth(e.day, ty, tm);
        return d <= today ? { ...e, d } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (byAmt ? b.amt - a.amt : b.d - a.d));
  }, [events, ty, tm, today, byAmt]);

  const drawCurl = useCallback((t) => {
    const T = turningRef.current;
    if (!T) return;
    const { H, W, front, roll } = T;
    T.t = t;
    const bend = Math.sin(Math.PI * t);
    const R = 18 + bend * 62;
    const y = H * (1 - t);
    const tilt = bend * 20;
    const cut = y - R / 2;
    front.style.clipPath = `polygon(0 0,100% 0,100% ${Math.max(0, cut - tilt)}px,0 ${Math.max(0, cut + tilt)}px)`;
    roll.style.height = `${R}px`;
    roll.style.top = `${y - R}px`;
    roll.style.transform = `skewY(${(-Math.atan((2 * tilt) / Math.max(1, W)) * 180) / Math.PI}deg)`;
    roll.style.opacity = String(Math.min(1, t * 12, (1 - t) * 5));
  }, []);

  const shiftMonth = useCallback((delta) => {
    setView((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }, []);

  const startCurl = useCallback(
    (step) => {
      const cal = calRef.current;
      const head = headRef.current;
      const grid = gridRef.current;
      if (!cal || !head || !grid) return;

      const snap = () => {
        const p = document.createElement('div');
        p.className = 'face';
        p.append(head.cloneNode(true), grid.cloneNode(true));
        return p;
      };

      let front;
      if (step > 0) {
        front = snap();
        shiftMonth(1);
      } else {
        shiftMonth(-1);
        front = snap();
        shiftMonth(1);
      }

      const leaf = document.createElement('div');
      const roll = document.createElement('div');
      leaf.className = 'leaf';
      leaf.inert = true;
      leaf.setAttribute('aria-hidden', 'true');
      roll.className = 'roll';
      leaf.append(front, roll);
      cal.append(leaf);

      turningRef.current = {
        step,
        leaf,
        front,
        roll,
        H: cal.offsetHeight,
        W: cal.offsetWidth,
        t: step > 0 ? 0 : 1,
        locked: false,
      };
      drawCurl(turningRef.current.t);
    },
    [drawCurl, shiftMonth]
  );

  const settleCurl = useCallback(
    (done) => {
      const T = turningRef.current;
      if (!T) return;
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const from = T.t;
      const to = (T.step > 0) === done ? 1 : 0;
      const t0 = performance.now();
      const dur = calm ? 0 : 200 + 550 * Math.abs(to - from);
      T.locked = true;

      const tick = (nowMs) => {
        const p = dur ? Math.min((nowMs - t0) / dur, 1) : 1;
        drawCurl(from + (to - from) * (1 - Math.pow(1 - p, 3)));
        if (p < 1) {
          requestAnimationFrame(tick);
          return;
        }
        if (T.step > 0 && !done) shiftMonth(-1);
        if (T.step < 0 && done) shiftMonth(-1);
        T.leaf.remove();
        turningRef.current = null;
      };

      requestAnimationFrame(tick);
    },
    [drawCurl, shiftMonth]
  );

  const turn = useCallback(
    (step) => {
      if (turningRef.current) return;
      startCurl(step);
      settleCurl(true);
    },
    [settleCurl, startCurl]
  );

  useEffect(() => {
    const onPointerMove = (e) => {
      if (dragStartYRef.current === null) return;
      const dy = e.clientY - dragStartYRef.current;
      if (!turningRef.current) {
        if (Math.abs(dy) < 8) return;
        dragMovedRef.current = true;
        startCurl(dy < 0 ? 1 : -1);
      }
      const T = turningRef.current;
      if (!T) return;
      const p = Math.max(0, Math.min(0.98, (-dy * T.step) / (T.H * 0.9)));
      drawCurl(T.step > 0 ? p : 1 - p);
    };

    const release = (cancel) => {
      if (dragStartYRef.current === null) return;
      dragStartYRef.current = null;
      const T = turningRef.current;
      if (!T || T.locked) return;
      const p = T.step > 0 ? T.t : 1 - T.t;
      settleCurl(!cancel && p > 0.2);
    };

    const onPointerUp = () => release(false);
    const onPointerCancel = () => release(true);
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        turn(e.key === 'ArrowUp' ? 1 : -1);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawCurl, settleCurl, startCurl, turn]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setTag('AUTO');
    setCategoryId(defaultCatId);
    setDay('5');
    setAmt('');
    setNotes('');
    setIsCreditCard(false);
    setColor('#05705a');
    setFormErr('');
  };

  const openEditForm = (ev) => {
    setEditingId(ev.id);
    setName(ev.name);
    setTag(ev.tag === '1X' ? '1X' : 'AUTO');
    setCategoryId(ev.categoryId || defaultCatId);
    setDay(String(ev.day));
    setAmt(String(ev.amt));
    setIsCreditCard(String(ev.notes || '').startsWith(CC_NOTE_PREFIX));
    setNotes(stripCreditCardPrefix(ev.notes));
    setColor(ev.c || '#05705a');
    setFormErr('');
    setShowAddForm(true);
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setFormErr('');
    setSaving(true);
    try {
      const cleanNotes = notes.trim();
      const finalNotes = isCreditCard
        ? `${CC_NOTE_PREFIX}${cleanNotes ? ` ${cleanNotes}` : ''}`
        : cleanNotes;
      const payload = {
        categoryId: categoryId || defaultCatId || null,
        name,
        tag,
        day: Number(day),
        amt: Number(amt),
        c: color,
        notes: finalNotes,
      };
      if (editingId) {
        await onUpdateEvent(editingId, payload);
      } else {
        await onAddEvent(payload);
      }
      resetForm();
      setShowAddForm(false);
    } catch (err) {
      setFormErr(err.message || 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cal-wrap">
      <h1 className="cal-sum">{formatMoney(stillToInvest, currency)}</h1>
      <p className="sub">Due this month (autopays &amp; investments)</p>

      <div className="cal-layout">
        <section
          className="cal"
          ref={calRef}
        onPointerDown={(e) => {
          if (!turningRef.current && !e.target.closest('button')) {
            dragStartYRef.current = e.clientY;
            dragMovedRef.current = false;
          }
        }}
      >
        <div className="rings">
          {Array.from({ length: 12 }).map((_, idx) => (
            <i key={idx} />
          ))}
        </div>

        <div className="head" ref={headRef}>
          <h2>
            {view.toLocaleString('en', { month: 'long' })} <span>{year}</span>
          </h2>
          <button
            type="button"
            id="prev"
            aria-label="Previous month"
            onClick={() => turn(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            id="next"
            aria-label="Next month"
            onClick={() => turn(1)}
          >
            ›
          </button>
        </div>

        <div className="grid" ref={gridRef}>
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <small key={d}>{d}</small>
          ))}
          {calendarCells.map(({ d, inM, isT, ev, key }) => {
            const isSelected =
              showAddForm && inM && Number(day) === d.getDate();
            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                onClick={() => {
                  if (dragMovedRef.current) return;
                  if (ev.length) {
                    openEditForm(ev[0]);
                  } else {
                    if (!inM) {
                      setView(new Date(d.getFullYear(), d.getMonth(), 1));
                    }
                    setEditingId(null);
                    setCategoryId(defaultCatId);
                    setDay(String(d.getDate()));
                    setNotes('');
                    setIsCreditCard(false);
                    setFormErr('');
                    setShowAddForm(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.currentTarget.click();
                  }
                }}
                className={`d ${inM ? '' : 'off'} ${isT && ev.length ? 'today-ev' : ''} ${isSelected ? 'selected' : ''}`}
                aria-label={
                  ev.length
                    ? `${d.getDate()}: ${ev.map((e) => e.name).join(', ')}`
                    : `Select day ${d.getDate()}`
                }
              >
                {ev.length ? (
                  <>
                    {resolveCompanyDomain(ev[0].name) ? (
                      <img
                        src={`https://api.companyenrich.com/logo/${encodeURIComponent(resolveCompanyDomain(ev[0].name))}`}
                        alt=""
                        className="ic"
                        style={{ background: '#fff', objectFit: 'contain', padding: 4 }}
                      />
                    ) : (
                      <span className="ic" style={{ background: ev[0].c }}>
                        {ev[0].tag}
                      </span>
                    )}
                    <b>
                      {d <= today ? '✓ ' : ''}
                      {d.getDate()}
                    </b>
                    <div className="cal-tip" role="tooltip">
                      {ev.map((item, idx) => (
                        <div className="cal-tip-row" key={`${item.id}-${idx}`}>
                          <span>{item.name}</span>
                          <strong>{formatMoney(item.amt, currency)}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <span className={isT ? 'today' : ''}>{d.getDate()}</span>
                )}
              </div>
            );
          })}
        </div>
        </section>

        <div className="cal-side">
          <div className="up">
        <h3>Upcoming</h3>
        <div className="up-actions">
          <button type="button" onClick={() => setByAmt((b) => !b)}>
            {byAmt ? 'By amount' : 'By date'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (showAddForm) {
                setShowAddForm(false);
                resetForm();
              } else {
                resetForm();
                setShowAddForm(true);
              }
            }}
          >
            {showAddForm ? 'Close' : '+ Add'}
          </button>
        </div>
      </div>

      {showAddForm ? (
        <form
          className="card"
          onSubmit={handleAddSubmit}
          style={{ display: 'grid', gap: '10px', marginBottom: '14px' }}
        >
          <label>
            Name
            <input
              required
              placeholder="Netflix, Hotstar, Index fund SIP..."
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <label>
              Type
              <select value={tag} onChange={(e) => setTag(e.target.value)}>
                <option value="AUTO">Autopay</option>
                <option value="1X">One-time</option>
              </select>
            </label>
            <label>
              Day (1–31)
              <input
                type="number"
                min="1"
                max="31"
                required
                value={day}
                onChange={(e) => setDay(e.target.value)}
              />
            </label>
            <label>
              Color
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                style={{ height: '40px', padding: '4px' }}
              />
            </label>
          </div>
          <label>
            Amount
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              value={amt}
              onChange={(e) => setAmt(e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              value={categoryId || defaultCatId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Notes (optional)
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          <div className="switch-row">
            <div>
              <div>Credit card expense</div>
              <p className="m" style={{ fontSize: '12px' }}>
                Tracked separately from final balance
              </p>
            </div>
            <button
              type="button"
              role="switch"
              className="switch"
              aria-checked={isCreditCard}
              aria-label="Credit card expense"
              onClick={() => setIsCreditCard((v) => !v)}
            >
              <i />
            </button>
          </div>
          {formErr ? <p className="out">{formErr}</p> : null}
          <button type="submit" className="p" disabled={saving}>
            {saving ? 'Saving...' : editingId ? 'Update event' : 'Save event'}
          </button>
        </form>
      ) : null}

      <div id="list">
        {upcomingList.length ? (
          upcomingList.map((e) => (
            <div className="cal-row" key={e.id}>
              <CompanyLogo
                name={e.name}
                size={40}
                borderRadius={11}
                fallback={
                  <span className="ic" style={{ background: e.c }}>
                    {e.tag}
                  </span>
                }
              />
              <div>
                {e.name}
                <small>
                  {e.d.toLocaleDateString('en-IN', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                  })}{' '}
                  · {e.tag === '1X' ? 'One-time' : 'Autopay'}
                </small>
              </div>
              <b>{formatMoney(e.amt, currency)}</b>
              <button
                type="button"
                aria-label={`Edit ${e.name}`}
                onClick={() => openEditForm(e)}
              >
                Edit
              </button>
              <button
                type="button"
                aria-label={`Delete ${e.name}`}
                onClick={() => onDeleteEvent(e.id)}
              >
                ×
              </button>
            </div>
          ))
        ) : (
          <p className="m">No upcoming autopays or investments scheduled.</p>
        )}
      </div>

      {pastList.length ? (
        <>
          <div className="up" style={{ marginTop: '24px' }}>
            <h3>Past</h3>
          </div>
          <div>
            {pastList.map((e) => (
              <div className="cal-row" key={`past-${e.id}`}>
                <CompanyLogo
                  name={e.name}
                  size={40}
                  borderRadius={11}
                  fallback={
                    <span className="ic" style={{ background: e.c }}>
                      {e.tag}
                    </span>
                  }
                />
                <div>
                  {e.name}
                  <small>
                    {e.d.toLocaleDateString('en-IN', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'short',
                    })}{' '}
                    · {e.tag === '1X' ? 'One-time' : 'Autopay'} · Done
                  </small>
                </div>
                <b>{formatMoney(e.amt, currency)}</b>
                <button
                  type="button"
                  aria-label={`Edit ${e.name}`}
                  onClick={() => openEditForm(e)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${e.name}`}
                  onClick={() => onDeleteEvent(e.id)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}
        </div>
      </div>
    </div>
  );
}
