import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { Drawer } from '../../components/common/Drawer';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  MapPin,
  Trash2,
  FolderKanban,
  User,
} from 'lucide-react';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const toLocalDateKey = (dateLike) => {
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const formatEventTimeLabel = (ev) => {
  if (ev.allDay || !ev.startDate) return 'All day';
  const d = new Date(ev.startDate);
  if (Number.isNaN(d.getTime())) return 'All day';
  if (d.getHours() === 0 && d.getMinutes() === 0) return 'All day';
  return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const formatPopoverHeaderDate = (date) => {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
};

export const CalendarView = ({ initialProjectId = '' }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [events, setEvents] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [myOnly, setMyOnly] = useState(false);

  // Add Event Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    projectId: initialProjectId,
    eventType: 'Meeting',
    startDate: new Date().toISOString().slice(0, 16),
    endDate: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
    location: '',
  });
  const [formLoading, setFormLoading] = useState(false);

  // Selected event detail drawer
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Overflow Popover State
  const [popover, setPopover] = useState({
    isOpen: false,
    pinned: false,
    date: null,
    events: [],
    top: 0,
    left: 0,
    triggerKey: '',
  });
  const popoverRef = useRef(null);
  const closeTimeoutRef = useRef(null);

  const cancelCloseTimer = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const closePopover = useCallback(() => {
    cancelCloseTimer();
    setPopover((prev) => (prev.isOpen ? { ...prev, isOpen: false, pinned: false } : prev));
  }, []);

  const scheduleClosePopover = useCallback(() => {
    cancelCloseTimer();
    closeTimeoutRef.current = setTimeout(() => {
      setPopover((prev) => (prev.pinned ? prev : { ...prev, isOpen: false }));
    }, 180);
  }, []);

  const fetchEvents = async () => {
    setIsLoading(true);
    try {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const start = new Date(year, month - 1, 1, 0, 0, 0).toISOString();
      const end = new Date(year, month + 2, 0, 23, 59, 59).toISOString();

      const params = new URLSearchParams({ start, end });
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (myOnly) params.append('myOnly', 'true');

      const res = await api.get(`/calendar?${params.toString()}`);
      setEvents(res.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await api.get('/projects?archived=false');
      setProjects(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    fetchEvents();
    closePopover();
  }, [currentDate, selectedProjectId, myOnly]);

  // Outside click, Escape, scroll close handlers for overflow popover
  useEffect(() => {
    if (!popover.isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closePopover();
      }
    };
    const handlePointerDown = (e) => {
      if (popoverRef.current && popoverRef.current.contains(e.target)) return;
      if (e.target.closest?.('[data-calendar-overflow-trigger="true"]')) return;
      closePopover();
    };
    const handleScroll = (e) => {
      if (popoverRef.current && popoverRef.current.contains(e.target)) return;
      closePopover();
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [popover.isOpen, closePopover]);

  const computePopoverPosition = (anchorEl, eventCount) => {
    const rect = anchorEl.getBoundingClientRect();
    const width = 300;
    const estimatedHeight = Math.min(340, 56 + eventCount * 54);
    const pad = 12;

    let left = rect.left;
    if (left + width > window.innerWidth - pad) {
      left = Math.max(pad, rect.right - width);
    }
    if (left < pad) left = pad;

    let top = rect.bottom + 6;
    if (top + estimatedHeight > window.innerHeight - pad) {
      const flippedTop = rect.top - estimatedHeight - 6;
      if (flippedTop >= pad) {
        top = flippedTop;
      } else {
        top = Math.max(pad, window.innerHeight - estimatedHeight - pad);
      }
    }
    return { top, left };
  };

  const openOverflowPopover = (anchorEl, date, dayEvents, pinned = false) => {
    if (!anchorEl) return;
    cancelCloseTimer();
    const dateKey = toLocalDateKey(date);
    const { top, left } = computePopoverPosition(anchorEl, dayEvents.length);
    setPopover({
      isOpen: true,
      pinned,
      date,
      events: dayEvents,
      top,
      left,
      triggerKey: dateKey,
    });
  };

  const handlePrevPeriod = () => {
    if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() - 7);
      setCurrentDate(d);
    } else {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    }
  };

  const handleNextPeriod = () => {
    if (viewMode === 'week') {
      const d = new Date(currentDate);
      d.setDate(d.getDate() + 7);
      setCurrentDate(d);
    } else {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const currentYear = currentDate.getFullYear();
  const years = Array.from({ length: 15 }, (_, i) => currentYear - 7 + i);

  const handleMonthChange = (e) => {
    const newMonth = parseInt(e.target.value, 10);
    setCurrentDate(new Date(currentDate.getFullYear(), newMonth, 1));
  };

  const handleYearChange = (e) => {
    const newYear = parseInt(e.target.value, 10);
    setCurrentDate(new Date(newYear, currentDate.getMonth(), 1));
  };

  const handleJumpToDate = (e) => {
    if (!e.target.value) return;
    const [y, m, d] = e.target.value.split('-').map(Number);
    setCurrentDate(new Date(y, m - 1, d));
  };

  const handleCreateEvent = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.post('/calendar', formData);
      setIsModalOpen(false);
      setFormData({
        title: '',
        description: '',
        projectId: selectedProjectId || (projects[0]?._id || ''),
        eventType: 'Meeting',
        startDate: new Date().toISOString().slice(0, 16),
        endDate: new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16),
        location: '',
      });
      notify.success('Event scheduled successfully.');
      await fetchEvents();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Creation failed');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteEvent = async (ev) => {
    if (!ev.isNativeEvent) return;
    const confirmed = await confirmDialog({
      title: 'Delete Calendar Event',
      message: `Are you sure you want to delete "${ev.title}"?`,
      confirmText: 'Delete Event',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/calendar/${ev.id}`);
      notify.success(`Calendar event "${ev.title}" deleted.`);
      setSelectedEvent(null);
      await fetchEvents();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete event');
    }
  };

  const handleEventClick = (ev) => {
    closePopover();
    setSelectedEvent(ev);
  };

  // Calendar Day Generation (Month or Week)
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const daysArray = [];

  if (viewMode === 'week') {
    const startOfWeek = new Date(currentDate);
    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay());
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      daysArray.push(d);
    }
  } else {
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < firstDayIndex; i++) {
      daysArray.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      daysArray.push(new Date(year, month, d));
    }
  }

  const getEventsForDay = (date) => {
    if (!date) return [];
    const dayKey = toLocalDateKey(date);
    return events.filter((e) => {
      const startKey = toLocalDateKey(e.startDate);
      const endKey = toLocalDateKey(e.endDate || e.startDate);
      return startKey && dayKey >= startKey && dayKey <= (endKey || startKey);
    });
  };

  const isToday = (date) => {
    if (!date) return false;
    const today = new Date();
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    );
  };

  return (
    <div className="space-y-4">
      {/* Calendar Bar */}
      <div className="bg-white p-4 rounded-lg border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handlePrevPeriod}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 transition-colors"
              title={viewMode === 'week' ? 'Previous Week' : 'Previous Month'}
              aria-label={viewMode === 'week' ? 'Previous Week' : 'Previous Month'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handleNextPeriod}
              className="p-1.5 rounded hover:bg-slate-100 text-slate-600 transition-colors"
              title={viewMode === 'week' ? 'Next Week' : 'Next Month'}
              aria-label={viewMode === 'week' ? 'Next Week' : 'Next Month'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Month Selector */}
          <select
            value={currentDate.getMonth()}
            onChange={handleMonthChange}
            className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded text-slate-800 focus:border-brand-500 outline-none cursor-pointer"
          >
            {MONTHS.map((mName, mIdx) => (
              <option key={mIdx} value={mIdx}>
                {mName}
              </option>
            ))}
          </select>

          {/* Year Selector */}
          <select
            value={currentDate.getFullYear()}
            onChange={handleYearChange}
            className="px-2.5 py-1 text-xs font-semibold bg-white border border-slate-200 rounded text-slate-800 focus:border-brand-500 outline-none cursor-pointer"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          {/* Jump to Date Control */}
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span className="text-[11px] font-medium text-slate-400">Jump:</span>
            <input
              type="date"
              value={toLocalDateKey(currentDate)}
              onChange={handleJumpToDate}
              className="px-2 py-0.5 text-xs bg-slate-50 border border-slate-200 rounded text-slate-700 focus:bg-white focus:border-brand-500 outline-none"
            />
          </div>

          {/* Month / Week View Switcher */}
          <div className="inline-flex rounded-md p-0.5 bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                viewMode === 'month' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Month
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                viewMode === 'week' ? 'bg-white text-slate-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Week
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMyOnly((v) => !v)}
            className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
              myOnly
                ? 'bg-brand-50 text-brand-700 border-brand-200'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            My Tasks & Events
          </button>

          {!initialProjectId && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          <Button size="xs" icon={Plus} onClick={() => setIsModalOpen(true)}>
            Schedule Event
          </Button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold text-slate-600 py-2">
          <div>Sun</div>
          <div>Mon</div>
          <div>Tue</div>
          <div>Wed</div>
          <div>Thu</div>
          <div>Fri</div>
          <div>Sat</div>
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 text-xs">
          {daysArray.map((date, idx) => {
            if (!date) {
              return <div key={`empty-${idx}`} className="min-h-[110px] bg-slate-50/40 p-2" />;
            }

            const dayEvents = getEventsForDay(date);
            const activeToday = isToday(date);
            const dateKey = toLocalDateKey(date);
            const isWeek = viewMode === 'week';
            const visibleEvents = isWeek ? dayEvents : dayEvents.slice(0, 3);
            const overflowCount = isWeek ? 0 : Math.max(0, dayEvents.length - 3);
            const isPopoverTriggerActive = popover.isOpen && popover.triggerKey === dateKey;

            return (
              <div
                key={dateKey}
                className={`${isWeek ? 'min-h-[260px]' : 'min-h-[112px]'} p-2 flex flex-col justify-between transition-colors hover:bg-slate-50/60 ${
                  activeToday ? 'bg-brand-50/30' : ''
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-semibold ${
                      activeToday ? 'bg-brand-600 text-white shadow-xs' : 'text-slate-700'
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="text-[10px] text-slate-400 font-medium">
                      {dayEvents.length} {dayEvents.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>

                <div className={`space-y-1 flex-1 ${isWeek ? 'overflow-y-auto max-h-[240px]' : ''}`}>
                  {visibleEvents.map((ev) => {
                    const timeStr = formatEventTimeLabel(ev);
                    const chipTooltip = `${ev.title}${ev.projectName ? ` • ${ev.projectName}` : ''} • ${timeStr}`;
                    return (
                      <button
                        type="button"
                        key={`${ev.entityType || 'ev'}-${ev.id}-${dateKey}`}
                        onClick={() => handleEventClick(ev)}
                        title={chipTooltip}
                        className="w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium truncate flex items-center gap-1 border hover:brightness-95 transition-all cursor-pointer"
                        style={{
                          backgroundColor: `${ev.color}15`,
                          borderColor: `${ev.color}40`,
                          color: ev.color,
                        }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-current shrink-0" />
                        {ev.projectKey && (
                          <span className="font-mono text-[9px] font-bold px-1 rounded bg-white/70 shrink-0">
                            {ev.projectKey}
                          </span>
                        )}
                        <span className="truncate">{ev.title}</span>
                      </button>
                    );
                  })}

                  {overflowCount > 0 && (
                    <button
                      type="button"
                      data-calendar-overflow-trigger="true"
                      aria-expanded={isPopoverTriggerActive}
                      onMouseEnter={(e) => openOverflowPopover(e.currentTarget, date, dayEvents, false)}
                      onMouseLeave={scheduleClosePopover}
                      onFocus={(e) => openOverflowPopover(e.currentTarget, date, dayEvents, false)}
                      onBlur={scheduleClosePopover}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isPopoverTriggerActive && popover.pinned) {
                          closePopover();
                        } else {
                          openOverflowPopover(e.currentTarget, date, dayEvents, true);
                        }
                      }}
                      className={`w-full text-left text-[11px] font-semibold px-1.5 py-0.5 rounded transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-brand-500 ${
                        isPopoverTriggerActive
                          ? 'bg-brand-100 text-brand-800'
                          : 'text-brand-600 hover:text-brand-800 hover:bg-brand-50'
                      }`}
                    >
                      +{overflowCount} more
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Themed Portal Overflow Popover */}
      {popover.isOpen &&
        popover.date &&
        createPortal(
          <div
            ref={popoverRef}
            onMouseEnter={cancelCloseTimer}
            onMouseLeave={scheduleClosePopover}
            role="dialog"
            aria-label={`Events for ${formatPopoverHeaderDate(popover.date)}`}
            style={{
              position: 'fixed',
              top: `${popover.top}px`,
              left: `${popover.left}px`,
              width: '300px',
              zIndex: 1250,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.12)',
            }}
            className="bg-white border border-slate-200 rounded-[10px] p-3 text-xs animate-in fade-in duration-150"
          >
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100">
              <span className="font-semibold text-slate-800">
                {formatPopoverHeaderDate(popover.date)}, {popover.events.length}{' '}
                {popover.events.length === 1 ? 'event' : 'events'}
              </span>
              <span className="text-[10px] text-slate-400">Click to open</span>
            </div>

            <div className="max-h-[260px] overflow-y-auto space-y-1.5 pr-1">
              {popover.events.map((ev) => {
                const timeStr = formatEventTimeLabel(ev);
                return (
                  <button
                    type="button"
                    key={`pop-${ev.entityType || 'ev'}-${ev.id}`}
                    onClick={() => handleEventClick(ev)}
                    className="w-full text-left p-2 rounded-lg border border-slate-100 hover:border-brand-200 hover:bg-slate-50 transition-colors flex items-start gap-2 cursor-pointer"
                  >
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: ev.color || '#026fc7' }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800 truncate" title={ev.title}>
                        {ev.title}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[10px] text-slate-500 flex items-center gap-1 truncate">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>{timeStr}</span>
                          {ev.projectKey && (
                            <span className="font-mono text-slate-400">· {ev.projectKey}</span>
                          )}
                        </span>
                        {ev.entityType === 'task' || ev.entityType === 'milestone' ? (
                          <StatusBadge status={ev.status} />
                        ) : (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded-full bg-sky-50 text-sky-700 border border-sky-200 shrink-0">
                            {ev.type}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}

      {/* Event / Task / Milestone Detail Drawer */}
      <Drawer
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.rawTitle || selectedEvent?.title || 'Event Details'}
        subtitle={selectedEvent?.type || 'Calendar Item'}
        width="max-w-md"
      >
        {selectedEvent && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {selectedEvent.status && <StatusBadge status={selectedEvent.status} />}
              {selectedEvent.priority && <PriorityBadge priority={selectedEvent.priority} />}
              {selectedEvent.taskId && (
                <span className="font-mono text-[11px] font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                  {selectedEvent.taskId}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
              {selectedEvent.projectName && (
                <div className="flex items-center gap-2 text-slate-700">
                  <FolderKanban className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>
                    Project:{' '}
                    <Link
                      to={`/projects/${selectedEvent.projectId}`}
                      onClick={() => setSelectedEvent(null)}
                      className="font-semibold text-brand-600 hover:underline"
                    >
                      {selectedEvent.projectName}
                    </Link>
                  </span>
                </div>
              )}

              <div className="flex items-center gap-2 text-slate-700">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                <span>
                  {new Date(selectedEvent.startDate).toLocaleString()}
                  {selectedEvent.endDate &&
                    toLocalDateKey(selectedEvent.endDate) !== toLocalDateKey(selectedEvent.startDate) &&
                    ` → ${new Date(selectedEvent.endDate).toLocaleString()}`}
                </span>
              </div>

              {selectedEvent.assigneeName && (
                <div className="flex items-center gap-2 text-slate-700">
                  <User className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Assignee: {selectedEvent.assigneeName}</span>
                </div>
              )}

              {selectedEvent.location && (
                <div className="flex items-center gap-2 text-slate-700">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>{selectedEvent.location}</span>
                </div>
              )}
            </div>

            {selectedEvent.description && (
              <div>
                <h4 className="font-semibold text-slate-700 mb-1">Description</h4>
                <p className="text-slate-600 whitespace-pre-wrap leading-relaxed bg-white p-3 rounded border border-slate-200">
                  {selectedEvent.description}
                </p>
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              {selectedEvent.entityType === 'task' && (
                <Link
                  to="/tasks"
                  onClick={() => setSelectedEvent(null)}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Open in My Tasks →
                </Link>
              )}
              {selectedEvent.entityType === 'milestone' && (
                <Link
                  to="/milestones"
                  onClick={() => setSelectedEvent(null)}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Open in Milestones →
                </Link>
              )}
              {selectedEvent.isNativeEvent && (
                <Button
                  size="xs"
                  variant="danger"
                  icon={Trash2}
                  onClick={() => handleDeleteEvent(selectedEvent)}
                >
                  Delete Event
                </Button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Schedule Event Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Schedule Calendar Event"
        subtitle="Create meetings, review milestones or company events"
        hasUnsavedChanges={Boolean(formData.title?.trim()) && !formLoading}
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Event Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Architecture Sync with Lead"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Event Type
              </label>
              <select
                value={formData.eventType}
                onChange={(e) => setFormData({ ...formData, eventType: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="Meeting">Meeting</option>
                <option value="Milestone">Milestone</option>
                <option value="Task Deadline">Task Deadline</option>
                <option value="Company Event">Company Event</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Project
              </label>
              <select
                value={formData.projectId}
                onChange={(e) => setFormData({ ...formData, projectId: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="">General (No project)</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Start Time *
              </label>
              <input
                type="datetime-local"
                required
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                End Time *
              </label>
              <input
                type="datetime-local"
                required
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Location / Video Call Link
            </label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="e.g. Google Meet link or Conference Room A"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(false)} disabled={formLoading}>
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={formLoading} disabled={formLoading}>
              {formLoading ? 'Saving…' : 'Save Event'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
