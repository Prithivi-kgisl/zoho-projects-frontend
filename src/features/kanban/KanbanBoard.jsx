import React, { useState, useEffect, useRef } from 'react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { StatusBadge, PriorityBadge } from '../../components/common/Badge';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { Drawer } from '../../components/common/Drawer';
import { Modal } from '../../components/common/Modal';
import { notify } from '../../components/common/Toast';
import {
  Columns3,
  Plus,
  Search,
  Calendar,
  User,
  ArrowRight,
  ArrowLeft,
  GripVertical,
  CheckCircle2,
  Trash2,
  Send,
  MessageSquare,
  Lock,
  Link as LinkIcon,
} from 'lucide-react';

export const KanbanBoard = ({ initialProjectId = '' }) => {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [search, setSearch] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  // Per-column visible item counts for large columns
  const [visibleLimits, setVisibleLimits] = useState({
    Open: 15,
    'In Progress': 15,
    'On Hold': 15,
    'In Review': 15,
    Completed: 15,
  });

  // Drag and Drop State
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverColumn, setDragOverColumn] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [movingTaskIds, setMovingTaskIds] = useState(() => new Set());
  const tasksRef = useRef([]);
  const moveQueueRef = useRef(Promise.resolve());
  const fetchSeqRef = useRef(0);

  // Detail Drawer State
  const [selectedTask, setSelectedTask] = useState(null);
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState(false);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newCommentContent, setNewCommentContent] = useState('');
  const [quickAddModal, setQuickAddModal] = useState({
    isOpen: false,
    status: 'Open',
    title: '',
    saving: false,
  });

  const COLUMNS = [
    { id: 'Open', title: 'Open', color: 'border-t-blue-500' },
    { id: 'In Progress', title: 'In Progress', color: 'border-t-brand-600' },
    { id: 'On Hold', title: 'On Hold', color: 'border-t-amber-500' },
    { id: 'In Review', title: 'In Review', color: 'border-t-purple-500' },
    { id: 'Completed', title: 'Completed', color: 'border-t-emerald-500' },
  ];

  const applyTasksState = (updater) => {
    setTasks((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      tasksRef.current = next;
      return next;
    });
  };

  const fetchKanbanTasks = async () => {
    const seq = ++fetchSeqRef.current;
    setIsLoading(true);
    try {
      const params = new URLSearchParams({ limit: 100 });
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (search) params.append('search', search);

      const res = await api.get(`/tasks?${params.toString()}`);
      if (seq !== fetchSeqRef.current) return;
      applyTasksState(res.data || []);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      notify.error(err.response?.data?.message || err.message || 'Failed to load Kanban tasks');
    } finally {
      if (seq === fetchSeqRef.current) {
        setIsLoading(false);
      }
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
    fetchKanbanTasks();
  }, [selectedProjectId, search]);

  const handleLoadMore = (columnId) => {
    setVisibleLimits((prev) => ({
      ...prev,
      [columnId]: (prev[columnId] || 15) + 15,
    }));
  };

  // Atomic, queued reorder persistence logic using server neighbor computation
  const persistTaskMove = (taskId, targetStatus, { beforeId = null, afterId = null, position = 'bottom' } = {}) => {
    if (!taskId || movingTaskIds.has(taskId)) return;

    setErrorNotice('');
    setMovingTaskIds((prev) => {
      const next = new Set(prev);
      next.add(taskId);
      return next;
    });

    moveQueueRef.current = moveQueueRef.current
      .then(async () => {
        const snapshotBeforeMove = tasksRef.current.map((t) => ({ ...t }));
        const taskToMove = snapshotBeforeMove.find((t) => String(t._id) === String(taskId));
        if (!taskToMove) return;

        const sourceStatus = taskToMove.status;
        const isSameColumn = sourceStatus === targetStatus;

        const sourceCol = snapshotBeforeMove
          .filter((t) => t.status === sourceStatus && String(t._id) !== String(taskId))
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a._id).localeCompare(String(b._id)));

        const destCol = isSameColumn
          ? [...sourceCol]
          : snapshotBeforeMove
              .filter((t) => t.status === targetStatus && String(t._id) !== String(taskId))
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a._id).localeCompare(String(b._id)));

        let insertIdx = destCol.length;
        if (afterId) {
          const iAfter = destCol.findIndex((t) => String(t._id) === String(afterId));
          if (iAfter !== -1) insertIdx = iAfter;
        } else if (beforeId) {
          const iBefore = destCol.findIndex((t) => String(t._id) === String(beforeId));
          if (iBefore !== -1) insertIdx = iBefore + 1;
        } else if (position === 'top') {
          insertIdx = 0;
        }

        const updatedCard = { ...taskToMove, status: targetStatus };
        destCol.splice(insertIdx, 0, updatedCard);

        const nextDestCol = destCol.map((t, idx) => ({ ...t, order: idx * 10 }));
        const nextSourceCol = isSameColumn ? [] : sourceCol.map((t, idx) => ({ ...t, order: idx * 10 }));

        // Optimistic immutable state update
        applyTasksState((prev) => {
          const untouched = prev.filter(
            (t) => t.status !== sourceStatus && t.status !== targetStatus && String(t._id) !== String(taskId)
          );
          return [...untouched, ...nextSourceCol, ...nextDestCol].sort(
            (a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a._id).localeCompare(String(b._id))
          );
        });

        try {
          const res = await api.patch('/tasks/reorder', {
            taskId,
            targetStatus,
            beforeId: beforeId || undefined,
            afterId: afterId || undefined,
            position,
          });

          // Reconcile state with authoritative server response (order, status, progress, isBlocked/blockers)
          const serverUpdated = res?.data?.updatedTasks || [];
          if (serverUpdated.length > 0) {
            const byId = new Map(serverUpdated.map((t) => [String(t._id), t]));
            applyTasksState((prev) =>
              prev
                .map((t) => (byId.has(String(t._id)) ? byId.get(String(t._id)) : t))
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || String(a._id).localeCompare(String(b._id)))
            );
          }
        } catch (err) {
          // Restore exact pre-move immutable snapshot and display server's specific reason
          applyTasksState(snapshotBeforeMove);
          const errorMsg =
            err.response?.data?.message ||
            err.message ||
            (typeof err === 'string' ? err : 'Failed to move task.');
          setErrorNotice(errorMsg);
          notify.error(errorMsg);
        }
      })
      .finally(() => {
        setMovingTaskIds((prev) => {
          const next = new Set(prev);
          next.delete(taskId);
          return next;
        });
      });
  };

  // Drag Handlers
  const handleDragStart = (e, task) => {
    if (movingTaskIds.has(task._id)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', task._id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggedTaskId(task._id);
  };

  const handleDragEnd = () => {
    setDraggedTaskId(null);
    setDragOverColumn(null);
    setDragOverIndex(null);
  };

  const handleCardDragOver = (e, colId, cardId, colDisplayedTasks) => {
    e.preventDefault();
    e.stopPropagation();

    const otherCards = colDisplayedTasks.filter((t) => String(t._id) !== String(draggedTaskId));
    const idxInOther = otherCards.findIndex((t) => String(t._id) === String(cardId));
    if (idxInOther === -1) {
      setDragOverColumn(colId);
      setDragOverIndex(otherCards.length);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - rect.top;
    const isLowerHalf = offsetY > rect.height / 2;
    const targetIdx = isLowerHalf ? idxInOther + 1 : idxInOther;

    setDragOverColumn(colId);
    setDragOverIndex(targetIdx);
  };

  const handleColumnDragOver = (e, colId, colDisplayedTasks) => {
    e.preventDefault();
    const otherCount = colDisplayedTasks.filter((t) => String(t._id) !== String(draggedTaskId)).length;
    setDragOverColumn(colId);
    setDragOverIndex(otherCount);
  };

  const handleDropOnColumn = (e, colId, colDisplayedTasks) => {
    e.preventDefault();
    e.stopPropagation();

    const taskId = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    const activeDropCol = dragOverColumn;
    const activeDropIdx = dragOverIndex;
    setDragOverColumn(null);
    setDragOverIndex(null);

    if (!taskId) return;

    const otherDisplayed = colDisplayedTasks.filter((t) => String(t._id) !== String(taskId));
    const rawSlot =
      activeDropCol === colId && activeDropIdx !== null ? activeDropIdx : otherDisplayed.length;
    const slot = Math.max(0, Math.min(rawSlot, otherDisplayed.length));

    const beforeId = slot > 0 ? otherDisplayed[slot - 1]._id : null;
    const afterId = slot < otherDisplayed.length ? otherDisplayed[slot]._id : null;
    const position = slot === 0 ? 'top' : 'bottom';

    persistTaskMove(taskId, colId, { beforeId, afterId, position });
  };

  const handleMoveTaskButton = (taskId, targetStatus) => {
    persistTaskMove(taskId, targetStatus, { position: 'bottom' });
  };

  const handleQuickAdd = (columnStatus) => {
    const targetProj = selectedProjectId || projects[0]?._id;
    if (!targetProj) {
      notify.warning('Please create or select a project first.');
      return;
    }
    setQuickAddModal({
      isOpen: true,
      status: columnStatus,
      title: '',
      saving: false,
    });
  };

  const submitQuickAdd = async (e) => {
    e.preventDefault();
    const title = quickAddModal.title.trim();
    if (!title) return;

    const targetProj = selectedProjectId || projects[0]?._id;
    if (!targetProj) {
      notify.warning('Please create or select a project first.');
      return;
    }

    setQuickAddModal((prev) => ({ ...prev, saving: true }));
    try {
      const columnStatus = quickAddModal.status;
      const columnTasks = tasks.filter((t) => t.status === columnStatus);
      const nextOrder = (columnTasks.length + 1) * 10;

      await api.post('/tasks', {
        title,
        status: columnStatus,
        projectId: targetProj,
        dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        order: nextOrder,
      });

      notify.success(`Task "${title}" added to ${columnStatus}.`);
      setQuickAddModal({ isOpen: false, status: 'Open', title: '', saving: false });
      fetchKanbanTasks();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to create task'));
      setQuickAddModal((prev) => ({ ...prev, saving: false }));
    }
  };

  // Open Detail Drawer
  const openTaskDetail = async (taskId) => {
    try {
      const res = await api.get(`/tasks/${taskId}`);
      setSelectedTask(res.data);
      setIsDetailDrawerOpen(true);
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to load task details');
    }
  };

  const handleDrawerStatusChange = async (newStatus) => {
    if (!selectedTask) return;
    try {
      await api.patch(`/tasks/${selectedTask._id}/status`, { status: newStatus });
      setSelectedTask((prev) => ({ ...prev, status: newStatus }));
      notify.success(`Task status updated to "${newStatus}".`);
      fetchKanbanTasks();
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to update status'));
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!newSubtaskTitle.trim() || !selectedTask) return;

    try {
      const res = await api.post(`/tasks/${selectedTask._id}/subtasks`, {
        title: newSubtaskTitle,
      });
      setSelectedTask((prev) => ({
        ...prev,
        subtasks: [...(prev.subtasks || []), res.data],
      }));
      setNewSubtaskTitle('');
      fetchKanbanTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleSubtask = async (subtaskId) => {
    if (!selectedTask) return;
    try {
      const res = await api.patch(`/tasks/${selectedTask._id}/subtasks/${subtaskId}`);
      setSelectedTask((prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((s) => (s._id === subtaskId ? res.data : s)),
      }));
      fetchKanbanTasks();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newCommentContent.trim() || !selectedTask) return;

    try {
      const res = await api.post(`/tasks/${selectedTask._id}/comments`, {
        content: newCommentContent,
      });
      setSelectedTask((prev) => ({
        ...prev,
        comments: [res.data, ...(prev.comments || [])],
      }));
      setNewCommentContent('');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-4">
      {/* Board Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <Columns3 className="w-4 h-4 text-brand-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-800">Interactive Kanban Board</h2>
            <p className="text-[11px] text-slate-400">
              Drag cards between lanes or reorder within a column. Order persists automatically in MongoDB.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Filter tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none w-44"
            />
          </div>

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
        </div>
      </div>

      {/* Error Notice */}
      {errorNotice && (
        <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md shadow-xs flex items-center justify-between">
          <span>{errorNotice}</span>
          <button onClick={() => setErrorNotice('')} className="font-bold text-rose-800">
            ✕
          </button>
        </div>
      )}

      {/* Kanban Columns Canvas */}
      {isLoading ? (
        <LoadingSpinner text="Rendering Kanban lanes..." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3.5 items-start overflow-x-auto pb-4">
          {COLUMNS.map((col, colIdx) => {
            const allColumnTasks = tasks
              .filter((t) => t.status === col.id)
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

            const visibleLimit = visibleLimits[col.id] || 15;
            const displayedTasks = allColumnTasks.slice(0, visibleLimit);
            const otherDisplayed = displayedTasks.filter((t) => String(t._id) !== String(draggedTaskId));
            const remainingCount = allColumnTasks.length - displayedTasks.length;

            const isColumnTargeted = dragOverColumn === col.id;
            let otherRenderCursor = 0;

            return (
              <div
                key={col.id}
                data-testid={`kanban-col-${col.id.toLowerCase().replace(/\s+/g, '-')}`}
                onDragOver={(e) => handleColumnDragOver(e, col.id, displayedTasks)}
                onDrop={(e) => handleDropOnColumn(e, col.id, displayedTasks)}
                className={`bg-slate-100/90 rounded-lg border border-slate-200 border-t-4 ${
                  col.color
                } p-3 flex flex-col min-h-[500px] shadow-sm transition-colors ${
                  isColumnTargeted ? 'ring-2 ring-brand-400 bg-slate-100' : ''
                }`}
              >
                {/* Column Header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-xs text-slate-800">{col.title}</span>
                    <span className="text-[11px] font-bold bg-white text-slate-600 px-1.5 py-0.2 rounded-full border border-slate-200">
                      {allColumnTasks.length}
                    </span>
                  </div>

                  <button
                    onClick={() => handleQuickAdd(col.id)}
                    className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-white transition-colors"
                    title={`Add task to ${col.title}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Cards List */}
                <div className="space-y-2 flex-1 flex flex-col">
                  {displayedTasks.map((t) => {
                    const isDraggingThis = draggedTaskId === t._id;
                    const isMovingThis = movingTaskIds.has(t._id);
                    const slotPos = isDraggingThis ? -1 : otherRenderCursor++;
                    const showDropIndicatorBefore =
                      isColumnTargeted && !isDraggingThis && dragOverIndex === slotPos;

                    return (
                      <React.Fragment key={t._id}>
                        {/* Drop Position Indicator */}
                        {showDropIndicatorBefore && (
                          <div className="h-1 bg-brand-500 rounded-full my-1 shadow-sm transition-all" />
                        )}

                        <div
                          draggable={!isMovingThis}
                          onDragStart={(e) => handleDragStart(e, t)}
                          onDragEnd={handleDragEnd}
                          onDragOver={(e) => handleCardDragOver(e, col.id, t._id, displayedTasks)}
                          onClick={() => openTaskDetail(t._id)}
                          className={`bg-white p-3 rounded-md border border-slate-200 shadow-xs hover:border-brand-300 hover:shadow-sm transition-all text-xs space-y-2 ${
                            isMovingThis ? 'opacity-60 cursor-wait' : 'cursor-grab active:cursor-grabbing'
                          } select-none ${
                            isDraggingThis ? 'opacity-40 border-dashed border-slate-400 scale-[0.98]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <GripVertical className="w-3 h-3 text-slate-300" />
                              <span className="font-mono text-[10px] font-bold text-slate-500">
                                {t.taskId}
                              </span>
                              {t.projectId?.key && (
                                <span className="font-mono text-[9px] font-semibold px-1.5 py-0.2 rounded bg-slate-100 text-slate-700 border border-slate-200">
                                  {t.projectId.key}
                                </span>
                              )}
                              {t.subprojectId?.code && (
                                <span className="font-mono text-[9px] font-semibold px-1.5 py-0.2 rounded bg-brand-50 text-brand-700 border border-brand-200">
                                  {t.subprojectId.code}
                                </span>
                              )}
                              {t.isBlocked && (
                                <span
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded text-[9px] font-medium bg-rose-50 text-rose-700 border border-rose-200"
                                  title={`Blocked by: ${(t.blockers || [])
                                    .map((b) => `${b.taskId}: "${b.title}" (${b.status})`)
                                    .join(', ')}`}
                                >
                                  <Lock className="w-2.5 h-2.5" /> Blocked
                                </span>
                              )}
                            </div>
                            <PriorityBadge priority={t.priority} />
                          </div>

                          <h4 className="font-semibold text-slate-800 line-clamp-2 leading-snug hover:text-brand-600 transition-colors">
                            {t.title}
                          </h4>

                          <div className="flex items-center justify-between pt-1 border-t border-slate-100 text-[11px] text-slate-400">
                            <span className="truncate max-w-[100px] text-slate-600">
                              {t.assigneeId?.name || 'Unassigned'}
                            </span>
                            <span>{new Date(t.dueDate).toLocaleDateString()}</span>
                          </div>

                          {/* Lane Shift Buttons */}
                          <div
                            className="flex items-center justify-between pt-1 text-[10px] text-slate-400"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {colIdx > 0 ? (
                              <button
                                onClick={() => handleMoveTaskButton(t._id, COLUMNS[colIdx - 1].id)}
                                className="hover:text-brand-600 flex items-center gap-0.5 p-0.5 rounded transition-colors"
                                title={`Move to ${COLUMNS[colIdx - 1].title}`}
                              >
                                <ArrowLeft className="w-3 h-3" /> {COLUMNS[colIdx - 1].title}
                              </button>
                            ) : (
                              <span />
                            )}

                            {colIdx < COLUMNS.length - 1 ? (
                              <button
                                onClick={() => handleMoveTaskButton(t._id, COLUMNS[colIdx + 1].id)}
                                className="hover:text-brand-600 flex items-center gap-0.5 p-0.5 rounded font-medium text-brand-600 transition-colors"
                                title={`Advance to ${COLUMNS[colIdx + 1].title}`}
                              >
                                {COLUMNS[colIdx + 1].title} <ArrowRight className="w-3 h-3" />
                              </button>
                            ) : (
                              <span />
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}

                  {/* Drop Indicator at end of column */}
                  {isColumnTargeted && dragOverIndex >= otherDisplayed.length && (
                    <div className="h-1 bg-brand-500 rounded-full my-1 shadow-sm transition-all" />
                  )}

                  {/* Empty Column Indicator */}
                  {allColumnTasks.length === 0 && (
                    <div className="py-12 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 rounded-md">
                      No tasks in this lane
                    </div>
                  )}

                  {/* Load More Button for Large Columns */}
                  {remainingCount > 0 && (
                    <button
                      onClick={() => handleLoadMore(col.id)}
                      className="w-full mt-2 py-1.5 px-2 bg-white hover:bg-slate-50 border border-slate-200 rounded text-[11px] font-medium text-brand-600 hover:text-brand-700 transition-colors shadow-xs"
                    >
                      Load More (+{remainingCount} tasks)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Details Drawer */}
      <Drawer
        isOpen={isDetailDrawerOpen}
        onClose={() => setIsDetailDrawerOpen(false)}
        title={selectedTask?.title || 'Task Details'}
        subtitle={`Task ID: ${selectedTask?.taskId} • Project: ${selectedTask?.projectId?.name}`}
        width="max-w-2xl"
      >
        {selectedTask && (
          <div className="space-y-6">
            {/* Metadata Bar */}
            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Status</span>
                <select
                  value={selectedTask.status}
                  onChange={(e) => handleDrawerStatusChange(e.target.value)}
                  className="font-medium bg-transparent border-none p-0 outline-none cursor-pointer text-slate-800"
                >
                  {COLUMNS.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Priority</span>
                <PriorityBadge priority={selectedTask.priority} />
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Assignee</span>
                <span className="font-semibold text-slate-700 truncate block">
                  {selectedTask.assigneeId?.name || 'Unassigned'}
                </span>
              </div>

              <div>
                <span className="text-[10px] text-slate-400 block uppercase font-medium">Due Date</span>
                <span className="font-semibold text-slate-700 block">
                  {new Date(selectedTask.dueDate).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Blocked Alert Banner if task has incomplete prerequisites */}
            {selectedTask.isBlocked && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2">
                <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold block">Task is Blocked</span>
                  <p className="text-[11px] text-rose-700 mt-0.5">
                    This task cannot move forward until its prerequisite tasks are completed:
                  </p>
                  <ul className="list-disc list-inside mt-1 space-y-0.5 text-[11px]">
                    {(selectedTask.blockers || []).map((b) => (
                      <li key={b._id || b.taskId}>
                        <span className="font-mono font-medium">{b.taskId}</span>: {b.title} (
                        <span className="font-semibold">{b.status}</span>)
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {/* Description */}
            <div>
              <h4 className="text-xs font-semibold text-slate-700 mb-1 uppercase tracking-wider">
                Description
              </h4>
              <p className="text-xs text-slate-600 bg-white p-3 rounded border border-slate-200 leading-relaxed">
                {selectedTask.description || 'No detailed description provided.'}
              </p>
            </div>

            {/* Dependencies Section */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <LinkIcon className="w-3.5 h-3.5 text-brand-600" />
                  Prerequisite Dependencies ({selectedTask.dependencies?.length || 0})
                </span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    selectedTask.isBlocked
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {selectedTask.isBlocked ? 'Blocked' : 'Ready'}
                </span>
              </h4>

              {(!selectedTask.dependencies || selectedTask.dependencies.length === 0) ? (
                <p className="text-xs text-slate-400 bg-slate-50 p-2.5 rounded border border-slate-100">
                  No prerequisite tasks mapped. This task can progress without blockers.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedTask.dependencies.map((dep) => {
                    const isDepCompleted =
                      dep.status === 'Completed' || dep.status === 'Closed';
                    return (
                      <div
                        key={dep._id}
                        className="flex items-center justify-between p-2 bg-slate-50 rounded border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-600 text-[11px]">
                            {dep.taskId}
                          </span>
                          <span className="font-medium text-slate-800">{dep.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={dep.status} />
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                              isDepCompleted
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {isDepCompleted ? 'Done' : 'Blocking'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Subtasks Checklist */}
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                <span>Subtasks & Checkpoints</span>
                <span className="text-slate-400 font-normal">
                  {selectedTask.subtasks?.filter((s) => s.isCompleted || s.status === 'Completed').length || 0} of{' '}
                  {selectedTask.subtasks?.length || 0} completed
                </span>
              </h4>

              <div className="space-y-1.5">
                {selectedTask.subtasks?.map((sub) => (
                  <div
                    key={sub._id}
                    onClick={() => handleToggleSubtask(sub._id)}
                    className="flex items-center gap-2.5 p-2 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 cursor-pointer text-xs transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={sub.isCompleted || sub.status === 'Completed'}
                      onChange={() => {}}
                      className="rounded text-brand-600 focus:ring-brand-500 cursor-pointer"
                    />
                    <span
                      className={`flex-1 ${
                        sub.isCompleted || sub.status === 'Completed' ? 'line-through text-slate-400' : 'text-slate-700'
                      }`}
                    >
                      {sub.title}
                    </span>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddSubtask} className="flex gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Add a new checklist deliverable..."
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
                />
                <Button type="submit" size="xs">
                  Add Item
                </Button>
              </form>
            </div>
          </div>
        )}
      </Drawer>

      {/* Quick Add Task Modal */}
      <Modal
        isOpen={quickAddModal.isOpen}
        onClose={() => setQuickAddModal({ isOpen: false, status: 'Open', title: '', saving: false })}
        title={`Add New Task (${quickAddModal.status})`}
        maxWidth="max-w-md"
        hasUnsavedChanges={quickAddModal.isOpen && Boolean(quickAddModal.title.trim()) && !quickAddModal.saving}
      >
        <form onSubmit={submitQuickAdd} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Task Title <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={quickAddModal.title}
              onChange={(e) => setQuickAddModal((prev) => ({ ...prev, title: e.target.value }))}
              placeholder={`Enter task title for ${quickAddModal.status}...`}
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-brand-500"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setQuickAddModal({ isOpen: false, status: 'Open', title: '', saving: false })}
              disabled={quickAddModal.saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              isLoading={quickAddModal.saving}
              disabled={quickAddModal.saving || !quickAddModal.title.trim()}
            >
              Create Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
