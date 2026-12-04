/**
 * Single Shared Status Style Map for Solution Proposals
 * Exact pill styles & colors:
 * Draft:             #F1F5F9 / #475569 / #E2E8F0 / #94A3B8
 * Pending Approval:  #FFFBEB / #B45309 / #FDE68A / #F59E0B
 * Approved:          #ECFDF5 / #047857 / #A7F3D0 / #10B981
 * Rejected:          #FEF2F2 / #B91C1C / #FECACA / #EF4444
 * Revision Required: #F5F3FF / #6D28D9 / #DDD6FE / #8B5CF6
 */

export const PROPOSAL_STATUS_ORDER = [
  'Draft',
  'Pending Approval',
  'Approved',
  'Revision Required',
  'Rejected',
];

export const normalizeProposalStatus = (status) => {
  if (!status) return 'Draft';
  const s = String(status).trim();
  if (
    s === 'Pending Approval' ||
    s === 'Pending PM Approval' ||
    s === 'Pending Admin Approval' ||
    s === 'Submitted'
  ) {
    return 'Pending Approval';
  }
  return s;
};

export const PROPOSAL_STATUS_CONFIG = {
  Draft: {
    key: 'Draft',
    label: 'Draft',
    color: '#94A3B8',
    bg: '#F1F5F9',
    text: '#475569',
    border: '#E2E8F0',
    dot: '#94A3B8',
    badgeClass: 'bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]',
    dotClass: 'bg-[#94A3B8]',
  },
  'Pending Approval': {
    key: 'Pending Approval',
    label: 'Pending Approval',
    color: '#F59E0B',
    bg: '#FFFBEB',
    text: '#B45309',
    border: '#FDE68A',
    dot: '#F59E0B',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    dotClass: 'bg-[#F59E0B]',
  },
  Approved: {
    key: 'Approved',
    label: 'Approved',
    color: '#10B981',
    bg: '#ECFDF5',
    text: '#047857',
    border: '#A7F3D0',
    dot: '#10B981',
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    dotClass: 'bg-[#10B981]',
  },
  'Revision Required': {
    key: 'Revision Required',
    label: 'Revision Required',
    color: '#8B5CF6',
    bg: '#F5F3FF',
    text: '#6D28D9',
    border: '#DDD6FE',
    dot: '#8B5CF6',
    badgeClass: 'bg-[#F5F3FF] text-[#6D28D9] border-[#DDD6FE]',
    dotClass: 'bg-[#8B5CF6]',
  },
  Rejected: {
    key: 'Rejected',
    label: 'Rejected',
    color: '#EF4444',
    bg: '#FEF2F2',
    text: '#B91C1C',
    border: '#FECACA',
    dot: '#EF4444',
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    dotClass: 'bg-[#EF4444]',
  },
};

export const getStatusConfig = (status) => {
  const normalized = normalizeProposalStatus(status);
  return PROPOSAL_STATUS_CONFIG[normalized] || PROPOSAL_STATUS_CONFIG.Draft;
};
