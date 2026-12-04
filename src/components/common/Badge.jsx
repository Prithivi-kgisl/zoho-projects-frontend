import React from 'react';
import { getStatusConfig, normalizeProposalStatus } from '../../utils/statusStyles';

export const Badge = ({ children, variant = 'default', size = 'sm', className = '' }) => {
  const variantStyles = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    primary: 'bg-blue-50 text-blue-700 border-blue-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    info: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  };

  const sizeStyles = {
    xs: 'px-1.5 py-0.5 text-[11px] leading-tight font-medium',
    sm: 'px-2 py-0.5 text-xs font-medium',
    md: 'px-2.5 py-1 text-xs font-semibold',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border ${variantStyles[variant] || variantStyles.default} ${sizeStyles[size] || sizeStyles.sm} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge = ({ status }) => {
  const norm = normalizeProposalStatus(status);
  const cfg = getStatusConfig(norm);

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 12px',
        height: '24px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: '600',
        lineHeight: '1',
        whiteSpace: 'nowrap',
        border: `1px solid ${cfg.border}`,
        backgroundColor: cfg.bg,
        color: cfg.text,
        boxSizing: 'border-box',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: cfg.dot,
          flexShrink: 0,
        }}
      />
      <span>{cfg.label}</span>
    </span>
  );
};

export const PriorityBadge = ({ priority }) => {
  const p = (priority || 'Medium').toLowerCase();
  let bg = '#F1F5F9';
  let text = '#475569';
  let border = '#E2E8F0';
  let dot = '#94A3B8';

  if (p === 'critical' || p === 'blocker') {
    bg = '#FEF2F2';
    text = '#B91C1C';
    border = '#FECACA';
    dot = '#EF4444';
  } else if (p === 'high') {
    bg = '#FFFBEB';
    text = '#B45309';
    border = '#FDE68A';
    dot = '#F59E0B';
  } else if (p === 'medium') {
    bg = '#EFF6FF';
    text = '#1D4ED8';
    border = '#BFDBFE';
    dot = '#3B82F6';
  }

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 12px',
        height: '24px',
        borderRadius: '9999px',
        fontSize: '12px',
        fontWeight: '600',
        lineHeight: '1',
        whiteSpace: 'nowrap',
        border: `1px solid ${border}`,
        backgroundColor: bg,
        color: text,
        boxSizing: 'border-box',
      }}
    >
      <span
        style={{
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          backgroundColor: dot,
          flexShrink: 0,
        }}
      />
      <span>{priority || 'Medium'}</span>
    </span>
  );
};
