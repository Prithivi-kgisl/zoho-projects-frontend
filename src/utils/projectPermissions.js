export const ADMIN_OR_PM_ROLES = ['super_admin', 'admin', 'project_manager'];

export const isAdminOrPM = (userOrRole) => {
  const role = typeof userOrRole === 'string' ? userOrRole : userOrRole?.role;
  return ADMIN_OR_PM_ROLES.includes(role);
};

export const canSeeProjectBudget = (user) => isAdminOrPM(user);

export const canManageProject = (user, project) => {
  if (!user) return false;
  if (project?.permissions?.canEdit !== undefined) {
    return Boolean(project.permissions.canEdit);
  }
  return isAdminOrPM(user);
};

export const canDeleteProject = (user, project) => {
  if (!user) return false;
  if (project?.permissions?.canDelete !== undefined) {
    return Boolean(project.permissions.canDelete);
  }
  return isAdminOrPM(user);
};

export const canManageTask = (user, task) => {
  if (!user) return false;
  if (isAdminOrPM(user)) return true;
  if (task?.permissions?.canEdit !== undefined) {
    return Boolean(task.permissions.canEdit);
  }
  return user.role !== 'client';
};
