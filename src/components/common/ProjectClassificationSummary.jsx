import React from 'react';

/**
 * Shared read-only summary displaying classification hierarchy and ownership
 * auto-filled from a selected Project (used in Problem Statement & Proposal forms).
 */
export const ProjectClassificationSummary = ({ project }) => {
  if (!project) return null;

  const pgText = project.practiceGroup?.code
    ? `${project.practiceGroup.code} – ${project.practiceGroup.name}`
    : project.practiceGroupId?.code
    ? `${project.practiceGroupId.code} – ${project.practiceGroupId.name}`
    : '—';
  const fnText = project.function?.code
    ? `${project.function.code} – ${project.function.name}`
    : project.functionId?.code
    ? `${project.functionId.code} – ${project.functionId.name}`
    : '—';
  const progText = project.program?.code
    ? `${project.program.code} – ${project.program.name}`
    : project.programId?.code
    ? `${project.programId.code} – ${project.programId.name}`
    : '—';

  return (
    <div
      data-testid="project-classification-summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs"
    >
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
          Practice Group
        </span>
        <span className="font-medium text-slate-800">{pgText}</span>
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
          Function
        </span>
        <span className="font-medium text-slate-800">{fnText}</span>
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
          Program
        </span>
        <span className="font-medium text-slate-800">{progText}</span>
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
          Project Key · Client
        </span>
        <span className="font-medium text-slate-800">
          <span className="font-mono font-bold text-brand-700">{project.key || '—'}</span> · {project.clientName || '—'}
        </span>
      </div>
      <div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
          Project Manager
        </span>
        <span className="font-medium text-slate-800">{project.projectManagerId?.name || '—'}</span>
      </div>
    </div>
  );
};
