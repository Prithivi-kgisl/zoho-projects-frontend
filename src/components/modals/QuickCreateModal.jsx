import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { closeQuickCreate } from '../../features/ui/uiSlice';
import api from '../../services/api';
import { CheckSquare, FolderKanban, Bug, Clock } from 'lucide-react';

export const QuickCreateModal = () => {
  const dispatch = useDispatch();
  const isOpen = useSelector((state) => state.ui.quickCreateOpen);
  const type = useSelector((state) => state.ui.quickCreateType);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleClose = () => {
    setTitle('');
    setDescription('');
    setSuccessMsg('');
    setErrorMsg('');
    dispatch(closeQuickCreate());
  };

  const getTitle = () => {
    switch (type) {
      case 'project':
        return 'Quick Create Project';
      case 'issue':
        return 'Quick Log Bug / Issue';
      case 'timesheet':
        return 'Quick Log Time Entry';
      case 'task':
      default:
        return 'Quick Create Task';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (type === 'task') {
        await api.post('/tasks/quick', { title, description });
        setSuccessMsg('Task created successfully! Refreshing...');
      } else if (type === 'project') {
        await api.post('/projects/quick', { name: title, description });
        setSuccessMsg('Project created successfully! Refreshing...');
      } else if (type === 'issue') {
        await api.post('/issues/quick', { title, description });
        setSuccessMsg('Issue logged successfully! Refreshing...');
      } else {
        await api.post('/timesheets/quick', { description: title, hours: 1 });
        setSuccessMsg('Time entry logged! Refreshing...');
      }

      setTimeout(() => {
        handleClose();
        window.location.reload();
      }, 800);
    } catch (err) {
      setErrorMsg(typeof err === 'string' ? err : err.message || 'Operation failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={getTitle()}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && (
          <div className="p-3 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="p-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
            {successMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            {type === 'project' ? 'Project Name' : type === 'timesheet' ? 'Work Description' : 'Title'} *
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              type === 'project'
                ? 'e.g. Mobile App Redesign'
                : type === 'issue'
                ? 'e.g. Login button disabled on mobile'
                : type === 'timesheet'
                ? 'e.g. Frontend layout styling'
                : 'e.g. Implement user authentication'
            }
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Add relevant notes or details..."
            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none resize-none"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" size="sm" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" size="sm" isLoading={isLoading}>
            Create
          </Button>
        </div>
      </form>
    </Modal>
  );
};
