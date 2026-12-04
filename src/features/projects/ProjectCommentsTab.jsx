import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { MessageSquare, Send, Edit2, Trash2, Tag, Check, X } from 'lucide-react';
import { isAdminOrPM } from '../../utils/projectPermissions';

export const ProjectCommentsTab = ({ projectId }) => {
  const currentUser = useSelector((state) => state.auth.user);
  const canModerate = isAdminOrPM(currentUser);

  const [comments, setComments] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, pages: 1 });

  // Add Comment Form
  const [newContent, setNewContent] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Editing Comment
  const [editingCommentId, setEditingCommentId] = useState(null);
  const [editContent, setEditContent] = useState('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const fetchComments = async (page = 1) => {
    setIsLoading(true);
    try {
      const res = await api.get(`/projects/${projectId}/comments?page=${page}&limit=${pagination.limit}`);
      setComments(res.data || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjectTasks = async () => {
    try {
      const res = await api.get(`/tasks?projectId=${projectId}&limit=100`);
      setTasks(res.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchComments(1);
    fetchProjectTasks();
  }, [projectId]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newContent.trim()) return;

    setIsSubmitting(true);
    setFormError('');

    try {
      const res = await api.post(`/projects/${projectId}/comments`, {
        content: newContent.trim(),
        taskId: selectedTaskId || undefined,
      });

      setComments((prev) => [...prev, res.data]);
      setPagination((prev) => ({ ...prev, total: prev.total + 1 }));
      setNewContent('');
      setSelectedTaskId('');
    } catch (err) {
      setFormError(typeof err === 'string' ? err : err.message || 'Failed to post comment');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (comment) => {
    setEditingCommentId(comment._id);
    setEditContent(comment.content);
  };

  const handleSaveEdit = async (commentId) => {
    if (!editContent.trim()) return;

    setIsSavingEdit(true);
    try {
      const res = await api.put(`/projects/${projectId}/comments/${commentId}`, {
        content: editContent.trim(),
      });

      setComments((prev) =>
        prev.map((c) => (c._id === commentId ? res.data : c))
      );
      setEditingCommentId(null);
      setEditContent('');
      notify.success('Comment updated.');
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to update comment'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    const confirmed = await confirmDialog({
      title: 'Delete Comment',
      message: 'Delete this comment permanently?',
      confirmText: 'Delete Comment',
      variant: 'danger',
    });
    if (!confirmed) return;

    try {
      await api.delete(`/projects/${projectId}/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
      notify.success('Comment deleted.');
    } catch (err) {
      notify.error(err.response?.data?.message || (typeof err === 'string' ? err : err.message || 'Failed to delete comment'));
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-100 gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-800 flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-brand-600" />
            Project Comments & Threaded Discussion
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Share updates, discuss deliverables, and tag specific project tasks.
          </p>
        </div>
        <span className="text-xs text-slate-500 font-medium">
          {pagination.total} total comments
        </span>
      </div>

      {/* Add Comment Box */}
      <form onSubmit={handleAddComment} className="bg-slate-50/70 p-4 rounded-lg border border-slate-200 space-y-3">
        {formError && (
          <div className="p-2.5 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded">
            {formError}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Write a Comment or Status Update
          </label>
          <textarea
            rows={3}
            placeholder="Type your message, meeting notes, or project update..."
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            disabled={isSubmitting}
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          {/* Optional Task Tagging */}
          <div className="flex items-center gap-2">
            <Tag className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={selectedTaskId}
              onChange={(e) => setSelectedTaskId(e.target.value)}
              className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded text-slate-700 outline-none focus:border-brand-500"
            >
              <option value="">Tag a task (Optional - General Comment)</option>
              {tasks.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.taskId}: {t.title}
                </option>
              ))}
            </select>
          </div>

          <Button
            type="submit"
            size="sm"
            icon={Send}
            isLoading={isSubmitting}
            disabled={!newContent.trim()}
          >
            Post Comment
          </Button>
        </div>
      </form>

      {/* Comments List */}
      {isLoading ? (
        <LoadingSpinner text="Loading project comments..." />
      ) : comments.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No comments yet"
          description="Start the discussion by posting the first comment or project update above."
        />
      ) : (
        <div className="space-y-4">
          <div className="divide-y divide-slate-100">
            {comments.map((c) => {
              const isAuthor =
                c.authorId?._id === currentUser?._id ||
                c.authorId === currentUser?._id;
              const canEditOrDelete = isAuthor || canModerate;
              const isEditing = editingCommentId === c._id;

              return (
                <div key={c._id} className="py-4 space-y-2 text-xs">
                  {/* Author Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-700 border border-brand-200 flex items-center justify-center font-bold text-xs shrink-0">
                        {c.authorId?.name?.charAt(0) || 'U'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-800">
                            {c.authorId?.name || 'Team Member'}
                          </span>
                          {c.authorId?.role && (
                            <span className="text-[10px] text-slate-400 font-mono uppercase bg-slate-100 px-1.5 py-0.2 rounded border border-slate-200">
                              {c.authorId.role}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.createdAt).toLocaleString([], {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </span>
                      </div>
                    </div>

                    {/* Task Reference Tag & Action Buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      {c.taskId && (
                        <span
                          className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded bg-brand-50 text-brand-700 border border-brand-200 font-medium max-w-[200px] truncate"
                          title={`Linked Task: ${c.taskId.taskId} - ${c.taskId.title}`}
                        >
                          <Tag className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{c.taskId.taskId}</span>
                        </span>
                      )}

                      {canEditOrDelete && !isEditing && (
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleStartEdit(c)}
                            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                            title="Edit comment"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteComment(c._id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Delete comment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Comment Body / Edit Field */}
                  {isEditing ? (
                    <div className="pl-10 space-y-2 pt-1">
                      <textarea
                        rows={2}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="w-full px-3 py-1.5 text-xs bg-white border border-brand-500 rounded outline-none"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingCommentId(null)}
                          className="px-2 py-1 text-[11px] rounded text-slate-500 hover:bg-slate-100"
                        >
                          Cancel
                        </button>
                        <Button
                          size="xs"
                          icon={Check}
                          isLoading={isSavingEdit}
                          onClick={() => handleSaveEdit(c._id)}
                        >
                          Save
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="pl-10 text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {c.content}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
              <span className="text-slate-500">
                Page {pagination.page} of {pagination.pages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={pagination.page <= 1}
                  onClick={() => {
                    const prevPage = pagination.page - 1;
                    setPagination((p) => ({ ...p, page: prevPage }));
                    fetchComments(prevPage);
                  }}
                >
                  Previous
                </Button>
                <Button
                  size="xs"
                  variant="secondary"
                  disabled={pagination.page >= pagination.pages}
                  onClick={() => {
                    const nextPage = pagination.page + 1;
                    setPagination((p) => ({ ...p, page: nextPage }));
                    fetchComments(nextPage);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

