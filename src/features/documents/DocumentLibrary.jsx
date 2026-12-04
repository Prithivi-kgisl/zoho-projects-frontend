import React, { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import api from '../../services/api';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { EmptyState } from '../../components/common/EmptyState';
import { Pagination } from '../../components/common/Pagination';
import { notify } from '../../components/common/Toast';
import { confirmDialog } from '../../components/common/ConfirmDialog';
import { isAdminOrPM } from '../../utils/projectPermissions';
import {
  FileText,
  Folder,
  FolderPlus,
  Upload,
  Download,
  Trash2,
  Edit2,
  Search,
  File,
  FileCode,
  Image as ImageIcon
} from 'lucide-react';

export const DocumentLibrary = ({ initialProjectId = '' }) => {
  const { user: currentUser } = useSelector((state) => state.auth);
  const canEditDoc = (doc) => {
    if (!currentUser || !doc) return false;
    if (isAdminOrPM(currentUser)) return true;
    return String(doc.uploadedById?._id || doc.uploadedById) === String(currentUser._id);
  };

  const [documents, setDocuments] = useState([]);
  const [folders, setFolders] = useState([]);
  const [projects, setProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, pages: 1 });

  // Filters
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [search, setSearch] = useState('');
  const [selectedFolderId, setSelectedFolderId] = useState('');

  // Modals
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);

  // Upload / Edit Form State
  const [uploadName, setUploadName] = useState('');
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadCategory, setUploadCategory] = useState('General');
  const [uploadProject, setUploadProject] = useState(initialProjectId);
  const [uploadFolderId, setUploadFolderId] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadLoading, setUploadLoading] = useState(false);

  // Folder Form State
  const [folderName, setFolderName] = useState('');

  const fetchDocuments = async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        page: String(pagination.page),
        limit: String(pagination.limit),
      });
      if (selectedProjectId) params.append('projectId', selectedProjectId);
      if (selectedFolderId) params.append('folderId', selectedFolderId);
      if (search) params.append('search', search);

      const res = await api.get(`/documents?${params.toString()}`);
      setDocuments(res.data?.documents || []);
      setFolders(res.data?.folders || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await api.get('/projects?archived=false');
      setProjects(res.data);
      if (!uploadProject && res.data.length > 0) {
        setUploadProject(res.data[0]._id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    setPagination((prev) => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  }, [selectedProjectId, selectedFolderId, search]);

  useEffect(() => {
    fetchDocuments();
  }, [selectedProjectId, selectedFolderId, search, pagination.page, pagination.limit]);

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!folderName.trim()) return;

    try {
      await api.post('/documents/folders', {
        name: folderName,
        projectId: selectedProjectId || undefined,
      });
      notify.success(`Folder "${folderName.trim()}" created.`);
      setIsFolderModalOpen(false);
      setFolderName('');
      fetchDocuments();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to create folder');
    }
  };

  const openUploadModal = () => {
    setEditingDoc(null);
    setUploadName('');
    setUploadDescription('');
    setUploadCategory('General');
    setUploadProject(selectedProjectId || (projects[0]?._id || ''));
    setUploadFolderId(selectedFolderId || '');
    setSelectedFile(null);
    setIsUploadModalOpen(true);
  };

  const openEditDocModal = (doc) => {
    setEditingDoc(doc);
    setUploadName(doc.name || '');
    setUploadDescription(doc.description || '');
    setUploadCategory(doc.category || 'General');
    setUploadProject(doc.projectId?._id || doc.projectId || '');
    setUploadFolderId(doc.folderId?._id || doc.folderId || '');
    setSelectedFile(null);
    setIsUploadModalOpen(true);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    setUploadLoading(true);

    try {
      if (editingDoc) {
        await api.put(`/documents/${editingDoc._id}`, {
          name: uploadName.trim(),
          description: uploadDescription,
          category: uploadCategory,
          folderId: uploadFolderId || null,
        });
        toast.success('Document metadata updated.');
      } else {
        const formData = new FormData();
        formData.append('name', uploadName);
        formData.append('description', uploadDescription);
        formData.append('category', uploadCategory);
        formData.append('projectId', uploadProject);
        if (uploadFolderId || selectedFolderId) formData.append('folderId', uploadFolderId || selectedFolderId);
        if (selectedFile) formData.append('file', selectedFile);

        await api.post('/documents/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Document uploaded successfully.');
      }

      setIsUploadModalOpen(false);
      setEditingDoc(null);
      setUploadName('');
      setUploadDescription('');
      setSelectedFile(null);
      await fetchDocuments();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Save failed');
    } finally {
      setUploadLoading(false);
    }
  };

  const handleDeleteDoc = async (id) => {
    const confirmed = await confirmDialog({
      title: 'Delete Document',
      message: 'Are you sure you want to delete this document? This action cannot be undone.',
      confirmText: 'Delete Document',
      variant: 'danger',
    });
    if (!confirmed) return;
    try {
      await api.delete(`/documents/${id}`);
      notify.success('Document deleted.');
      await fetchDocuments();
    } catch (err) {
      notify.error(err.response?.data?.message || err.message || 'Failed to delete document');
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  const getFileIcon = (fileType) => {
    if (fileType?.includes('image')) return <ImageIcon className="w-5 h-5 text-indigo-500" />;
    if (fileType?.includes('pdf')) return <FileText className="w-5 h-5 text-rose-500" />;
    if (fileType?.includes('json') || fileType?.includes('code'))
      return <FileCode className="w-5 h-5 text-amber-500" />;
    return <File className="w-5 h-5 text-slate-400" />;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Document Management Library</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Specifications, architecture diagrams, audit reports, and project deliverables.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="secondary"
            icon={FolderPlus}
            onClick={() => setIsFolderModalOpen(true)}
          >
            New Folder
          </Button>
          <Button size="xs" icon={Upload} onClick={openUploadModal}>
            Upload Document
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-3 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search documents..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:bg-white focus:border-brand-500 outline-none"
            />
          </div>

          {!initialProjectId && (
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Projects</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}

          {folders.length > 0 && (
            <select
              value={selectedFolderId}
              onChange={(e) => setSelectedFolderId(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded focus:border-brand-500 outline-none"
            >
              <option value="">All Folders</option>
              {folders.map((f) => (
                <option key={f._id} value={f._id}>
                  {f.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <span className="text-xs text-slate-500 font-medium">
          Total Assets: <span className="font-semibold text-slate-800">{documents.length}</span>
        </span>
      </div>

      {/* Documents Grid / Table */}
      {isLoading ? (
        <LoadingSpinner text="Loading files repository..." />
      ) : documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents uploaded"
          description="Upload project collateral, architecture charts or sprint specs."
          actionLabel="Upload First File"
          onAction={openUploadModal}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {documents.map((doc) => (
            <div
              key={doc._id}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm hover:border-brand-300 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="p-2 rounded bg-slate-50 border border-slate-100">
                    {getFileIcon(doc.fileType)}
                  </div>
                  <span className="text-[10px] font-mono font-medium text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                    {formatFileSize(doc.fileSize)}
                  </span>
                </div>

                <h4 className="font-semibold text-slate-800 text-xs line-clamp-1" title={doc.name}>
                  {doc.name}
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                  {doc.projectId?.name || 'Shared General File'}
                </p>
              </div>

              <div className="mt-4 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                <span className="truncate max-w-[120px]">
                  By {doc.uploadedById?.name || 'Staff'}
                </span>

                <div className="flex items-center gap-1">
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-slate-100 transition-colors"
                    title="Download / View"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  {canEditDoc(doc) && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditDocModal(doc)}
                        className="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        title="Edit"
                        aria-label="Edit document"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDoc(doc._id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        title="Delete"
                        aria-label="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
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
        limitOptions={[6, 12, 24, 48]}
        onPageChange={(newPage) => setPagination((prev) => ({ ...prev, page: newPage }))}
        onLimitChange={(newLimit) => setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }))}
        isLoading={isLoading}
      />

      {/* Upload / Edit Document Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          setEditingDoc(null);
        }}
        title={editingDoc ? 'Edit Document Details' : 'Upload Project Asset'}
        subtitle={
          editingDoc
            ? 'Update document title, category, folder, and description'
            : 'Store PDFs, diagrams, architecture specs or sprint deliverables'
        }
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Document Display Name *
            </label>
            <input
              type="text"
              required
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder="e.g. Cloud Architecture Matrix v1.4"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Category
              </label>
              <select
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
              >
                <option value="General">General</option>
                <option value="Architecture">Architecture</option>
                <option value="Specification">Specification</option>
                <option value="Audit / Compliance">Audit / Compliance</option>
                <option value="Deliverable">Deliverable</option>
              </select>
            </div>

            {!editingDoc ? (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Project *
                </label>
                <select
                  required
                  value={uploadProject}
                  onChange={(e) => setUploadProject(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                >
                  <option value="">Select Project</option>
                  {projects.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Folder
                </label>
                <select
                  value={uploadFolderId}
                  onChange={(e) => setUploadFolderId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none bg-white"
                >
                  <option value="">Root (No Folder)</option>
                  {folders.map((f) => (
                    <option key={f._id} value={f._id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {!editingDoc && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Select File
              </label>
              <input
                type="file"
                onChange={(e) => setSelectedFile(e.target.files[0])}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-xs file:font-semibold file:bg-brand-50 file:text-brand-700 hover:file:bg-brand-100 cursor-pointer"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description (Optional)
            </label>
            <textarea
              rows={2}
              value={uploadDescription}
              onChange={(e) => setUploadDescription(e.target.value)}
              placeholder="Notes or revisions summary..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setIsUploadModalOpen(false);
                setEditingDoc(null);
              }}
              disabled={uploadLoading}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm" isLoading={uploadLoading} disabled={uploadLoading}>
              {uploadLoading ? 'Saving…' : editingDoc ? 'Save Changes' : 'Upload File'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* New Folder Modal */}
      <Modal
        isOpen={isFolderModalOpen}
        onClose={() => setIsFolderModalOpen(false)}
        title="Create New Folder"
        subtitle="Organize document files logically"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Folder Name *
            </label>
            <input
              type="text"
              required
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. Sprint Deliverables"
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded focus:border-brand-500 outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" size="sm" onClick={() => setIsFolderModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Create Folder
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
