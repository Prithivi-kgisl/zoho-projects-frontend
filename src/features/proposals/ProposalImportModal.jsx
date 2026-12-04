import React, { useState } from 'react';
import api from '../../services/api';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { FileSpreadsheet, CheckCircle2, AlertCircle, Download, Table, Check } from 'lucide-react';

export const ProposalImportModal = ({ isOpen, onClose, onImportCompleted }) => {
  const [csvText, setCsvText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resultSummary, setResultSummary] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleDownloadTemplate = () => {
    const csvContent =
      'Practice Group Code,Practice Group,Function Code,Function,Program Code,Program,Project Key,Project Name,Sub Project Code,Sub Project Name\n' +
      'DIG,Digital Transformation,ENG,Engineering,PGM-01,Cloud Migration,PROJ-CLOUD,Cloud Infrastructure Revamp,SP-01,Storage Migration\n' +
      'FIN,Financial Services,SEC,Security,PGM-02,Compliance 2026,PROJ-SEC,Security Assessment,SP-02,Penetration Testing\n';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'projecthub_projects_subprojects_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCsvChange = (e) => {
    const val = e.target.value;
    setCsvText(val);

    if (!val.trim()) {
      setParsedPreview([]);
      return;
    }

    try {
      const lines = val
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length > 1) {
        const rows = lines.slice(1, 6).map((line) => {
          // Basic CSV row split
          return line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        });
        setParsedPreview(rows);
      } else {
        setParsedPreview([]);
      }
    } catch {
      setParsedPreview([]);
    }
  };

  const handleImport = async () => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      const res = await api.post('/proposals/import-csv', {
        csvText: csvText.trim() || undefined,
      });
      setResultSummary(res.data?.data || null);
      if (onImportCompleted) onImportCompleted();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Import failed. Please check CSV format.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import Projects & Subprojects from CSV">
      <div className="space-y-4 text-xs">
        {errorMsg && (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Real Columns Mapping & Template Header */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5 text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-brand-600" />
              Standard 10-Column Format:
            </span>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-brand-700 bg-brand-50 hover:bg-brand-100 dark:text-brand-300 dark:bg-brand-950/60 dark:hover:bg-brand-900/60 rounded-md border border-brand-200 dark:border-brand-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Download CSV Template
            </button>
          </div>
          <p className="font-mono text-[10.5px] bg-white dark:bg-slate-900 p-2 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 overflow-x-auto">
            Practice Group Code, Practice Group, Function Code, Function, Program Code, Program, Project Key, Project Name, Sub Project Code, Sub Project Name
          </p>
          <ul className="list-disc list-inside space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
            <li><strong>Idempotent:</strong> Re-importing existing project keys creates no duplicates.</li>
            <li><strong>Non-destructive:</strong> Existing projects and records are never overwritten.</li>
            <li><strong>Auto-Source:</strong> Leave blank to import pre-configured dataset.</li>
          </ul>
        </div>

        {/* Custom CSV text area */}
        {!resultSummary && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              CSV Content (Paste text below or leave blank for default dataset)
            </label>
            <textarea
              rows={4}
              placeholder="Paste raw CSV lines here..."
              value={csvText}
              onChange={handleCsvChange}
              className="w-full border border-slate-300 dark:border-slate-700 rounded-lg p-2 font-mono text-[11px] outline-none focus:border-brand-500 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
            />
          </div>
        )}

        {/* Client-side Preview Table */}
        {!resultSummary && parsedPreview.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
              <Table className="w-3.5 h-3.5 text-brand-600" />
              <span>Preview (First {parsedPreview.length} Rows):</span>
            </div>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-lg">
              <table className="w-full text-left text-[10px] divide-y divide-slate-200 dark:divide-slate-700">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-1.5">Project Key</th>
                    <th className="p-1.5">Project Name</th>
                    <th className="p-1.5">Subproject Code</th>
                    <th className="p-1.5">Subproject Name</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {parsedPreview.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                      <td className="p-1.5 font-mono font-medium text-slate-800 dark:text-slate-200">{row[6] || '-'}</td>
                      <td className="p-1.5 text-slate-600 dark:text-slate-300 truncate max-w-[140px]">{row[7] || '-'}</td>
                      <td className="p-1.5 font-mono text-slate-600 dark:text-slate-400">{row[8] || '-'}</td>
                      <td className="p-1.5 text-slate-600 dark:text-slate-300 truncate max-w-[140px]">{row[9] || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Result Summary */}
        {resultSummary && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2 text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Import Execution Summary</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="block text-emerald-600 dark:text-emerald-400">Total Rows</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-100 text-sm">{resultSummary.totalRows}</span>
              </div>
              <div>
                <span className="block text-emerald-600 dark:text-emerald-400">New Projects</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-100 text-sm">{resultSummary.importedProjects}</span>
              </div>
              <div>
                <span className="block text-emerald-600 dark:text-emerald-400">New Subprojects</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-100 text-sm">{resultSummary.importedSubprojects}</span>
              </div>
              <div>
                <span className="block text-emerald-600 dark:text-emerald-400">Skipped (Existed)</span>
                <span className="font-bold text-emerald-950 dark:text-emerald-100 text-sm">{resultSummary.skippedSubprojects + resultSummary.existingProjectsMatched}</span>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" onClick={onClose}>
            {resultSummary ? 'Done' : 'Cancel'}
          </Button>
          {!resultSummary && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleImport}
              loading={isSubmitting}
              icon={FileSpreadsheet}
            >
              Run Controlled Import
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
};
