/**
 * Shared Permission Helpers for Solution Proposals Module
 * Enforces role-based capabilities uniformly across the frontend
 */

export const APPROVER_ROLES = ['admin', 'super_admin', 'project_manager'];

export const isApproverRole = (userOrRole) => {
  const role = typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return APPROVER_ROLES.includes(role);
};

export const canReviewProposal = (user, proposal) => {
  if (!user || !proposal) return false;

  const pendingStatuses = [
    'Pending Approval',
    'Pending PM Approval',
    'Pending Admin Approval',
    'Submitted',
  ];

  if (!pendingStatuses.includes(proposal.status)) return false;

  const isAdmin = ['admin', 'super_admin'].includes(user.role);
  if (isAdmin) return true;

  return user.role === 'project_manager';

  return false;
};

export const canEditProposal = (user, proposal) => {
  if (!user || !proposal) return false;
  const authorId = String(proposal.proposedById?._id || proposal.proposedById || '');
  const currentUserId = String(user._id || '');
  const isAuthor = authorId === currentUserId;
  const isAdmin = ['admin', 'super_admin'].includes(user.role);

  return (isAuthor || isAdmin) && ['Draft', 'Revision Required'].includes(proposal.status);
};

export const canSubmitProposal = (user, proposal) => {
  if (!user || !proposal) return false;
  const authorId = String(proposal.proposedById?._id || proposal.proposedById || '');
  const currentUserId = String(user._id || '');
  const isAuthor = authorId === currentUserId;

  return isAuthor && ['Draft', 'Revision Required'].includes(proposal.status);
};

export const canDeleteProposal = (user, proposal) => {
  if (!user || !proposal) return false;
  const authorId = String(proposal.proposedById?._id || proposal.proposedById || '');
  const currentUserId = String(user._id || '');
  const isAuthor = authorId === currentUserId;
  const isAdmin = ['admin', 'super_admin'].includes(user.role);

  return (isAuthor || isAdmin) && proposal.status === 'Draft';
};
