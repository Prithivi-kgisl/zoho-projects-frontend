import React, { useState, useEffect } from 'react';
import api from '../../services/api';

/**
 * Reusable compact cascading classification filter selects driven by
 * GET /projects/classification-options:
 * Practice Group -> Function -> Program (optional Sub Project)
 */
export const ClassificationFilterBar = ({
  practiceGroupCode = '',
  functionCode = '',
  programCode = '',
  subprojectId = '',
  projectId = '',
  onChange,
  showFunction = true,
  showSubproject = false,
}) => {
  const [pgOptions, setPgOptions] = useState([]);
  const [fnOptions, setFnOptions] = useState([]);
  const [prgOptions, setPrgOptions] = useState([]);
  const [subprojects, setSubprojects] = useState([]);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const onProjectUpdated = () => setRefreshTick((t) => t + 1);
    window.addEventListener('projecthub:project-updated', onProjectUpdated);
    return () => window.removeEventListener('projecthub:project-updated', onProjectUpdated);
  }, []);

  useEffect(() => {
    let mounted = true;
    api
      .get('/projects/classification-options?level=practiceGroup&limit=50')
      .then((res) => {
        if (mounted) setPgOptions(res.data || []);
      })
      .catch(() => {
        if (mounted) setPgOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [refreshTick]);

  useEffect(() => {
    if (!showFunction) return;
    let mounted = true;
    const params = new URLSearchParams({ level: 'function', limit: '50' });
    if (practiceGroupCode) params.append('practiceGroupCode', practiceGroupCode);
    api
      .get(`/projects/classification-options?${params.toString()}`)
      .then((res) => {
        if (mounted) setFnOptions(res.data || []);
      })
      .catch(() => {
        if (mounted) setFnOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [showFunction, practiceGroupCode, refreshTick]);

  useEffect(() => {
    let mounted = true;
    const params = new URLSearchParams({ level: 'program', limit: '50' });
    if (practiceGroupCode) params.append('practiceGroupCode', practiceGroupCode);
    if (functionCode) params.append('functionCode', functionCode);
    api
      .get(`/projects/classification-options?${params.toString()}`)
      .then((res) => {
        if (mounted) setPrgOptions(res.data || []);
      })
      .catch(() => {
        if (mounted) setPrgOptions([]);
      });
    return () => {
      mounted = false;
    };
  }, [practiceGroupCode, functionCode, refreshTick]);

  useEffect(() => {
    if (!showSubproject) {
      setSubprojects([]);
      return;
    }
    let mounted = true;
    const q = projectId ? `?projectId=${projectId}` : '';
    api
      .get(`/subprojects${q}`)
      .then((res) => {
        if (mounted) setSubprojects(res.data || []);
      })
      .catch(() => {
        if (mounted) setSubprojects([]);
      });
    return () => {
      mounted = false;
    };
  }, [showSubproject, projectId, refreshTick]);

  return (
    <>
      <select
        aria-label="Filter by Practice Group"
        value={practiceGroupCode}
        onChange={(e) => {
          onChange?.({
            practiceGroupCode: e.target.value,
            functionCode: '',
            programCode: '',
          });
        }}
        className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none max-w-[175px]"
      >
        <option value="">All Practice Groups</option>
        {pgOptions.map((pg) => (
          <option key={pg.code} value={pg.code}>
            {pg.code} – {pg.name}
          </option>
        ))}
      </select>

      {showFunction && (
        <select
          aria-label="Filter by Function"
          value={functionCode}
          onChange={(e) => {
            onChange?.({
              practiceGroupCode,
              functionCode: e.target.value,
              programCode: '',
            });
          }}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none max-w-[175px]"
        >
          <option value="">All Functions</option>
          {fnOptions.map((fn) => (
            <option key={fn.code} value={fn.code}>
              {fn.code} – {fn.name}
            </option>
          ))}
        </select>
      )}

      <select
        aria-label="Filter by Program"
        value={programCode}
        onChange={(e) => {
          onChange?.({
            practiceGroupCode,
            functionCode,
            programCode: e.target.value,
          });
        }}
        className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none max-w-[175px]"
      >
        <option value="">All Programs</option>
        {prgOptions.map((pr) => (
          <option key={pr.code} value={pr.code}>
            {pr.code} – {pr.name}
          </option>
        ))}
      </select>

      {showSubproject && (
        <select
          aria-label="Filter by Sub Project"
          value={subprojectId}
          onChange={(e) => onChange?.({ subprojectId: e.target.value })}
          className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded focus:border-brand-500 outline-none max-w-[175px]"
        >
          <option value="">All Sub Projects</option>
          {subprojects.map((sp) => (
            <option key={sp._id} value={sp._id}>
              {sp.code ? `${sp.code} – ` : ''}{sp.name}
            </option>
          ))}
        </select>
      )}
    </>
  );
};
