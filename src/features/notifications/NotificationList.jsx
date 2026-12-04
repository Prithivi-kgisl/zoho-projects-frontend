import React, { useState, useEffect } from 'react';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { Bell, Check, CheckCheck, Clock, CheckSquare, Bug, Flag } from 'lucide-react';

export const NotificationList = () => {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, pages: 1 });

  const fetchNotifications = async () => {
    setIsLoading(true);
    try {
      const res = await api.get(`/notifications?page=${pagination.page}&limit=${pagination.limit}`);
      setNotifications(res.data || []);
      setUnreadCount(res.unreadCount || 0);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [pagination.page, pagination.limit]);

  const handleMarkAsRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error(err);
    }
  };

  const getIcon = (type) => {
    if (type?.includes('bug')) return <Bug className="w-4 h-4 text-rose-500" />;
    if (type?.includes('task')) return <CheckSquare className="w-4 h-4 text-brand-600" />;
    if (type?.includes('milestone')) return <Flag className="w-4 h-4 text-purple-500" />;
    if (type?.includes('timesheet')) return <Clock className="w-4 h-4 text-amber-500" />;
    return <Bell className="w-4 h-4 text-slate-400" />;
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Notification Center</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            System announcements, task reassignments, approvals, and deadline alerts.
          </p>
        </div>

        {unreadCount > 0 && (
          <Button size="xs" variant="secondary" icon={CheckCheck} onClick={handleMarkAllAsRead}>
            Mark All as Read ({unreadCount})
          </Button>
        )}
      </div>

      {/* Notifications List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm">
        {isLoading ? (
          <LoadingSpinner text="Loading notification feed..." />
        ) : notifications.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="All caught up!"
            description="You have no notifications in your inbox."
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((n) => (
              <div
                key={n._id}
                className={`p-4 flex items-start justify-between gap-3 transition-colors ${
                  !n.isRead ? 'bg-brand-50/20' : 'hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-full bg-slate-100 border border-slate-200 shrink-0 mt-0.5">
                    {getIcon(n.type)}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-semibold text-slate-800 text-xs">{n.title}</h4>
                      {!n.isRead && (
                        <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>

                {!n.isRead && (
                  <button
                    onClick={() => handleMarkAsRead(n._id)}
                    className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-slate-100 transition-colors"
                    title="Mark as read"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pagination Footer */}
        <Pagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          pages={pagination.pages}
          limitOptions={[10, 15, 30, 50]}
          onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
          onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
          isLoading={isLoading}
          className="p-3.5 bg-slate-50 border-t border-slate-200"
        />
      </div>
    </div>
  );
};
