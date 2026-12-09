// Model routing policy (pure): which model a task should run on, and whether privacy
// forbids it. Precedence: the task's executionPolicy.model (manual override always wins),
// then the project's routing.model, then the caller's default. A task that demands local
// execution (executionPolicy.privacy === 'local' or the project's routing.localOnly) is
// refused when the resolved provider is not in the explicit localProviders allowlist -
// a private task never silently goes to a cloud model (E8.4).
function validModel(model) {
  if (!model || typeof model !== 'object') return null;
  if (typeof model.providerID !== 'string' || !model.providerID) return null;
  if (typeof model.id !== 'string' || !model.id) return null;
  return { providerID: model.providerID, id: model.id };
}

export function resolveModel(state, task, { defaultModel = null, localProviders = [] } = {}) {
  const project = task?.projectId ? (state?.projects ?? {})[task.projectId] : null;
  const taskModel = validModel(task?.executionPolicy?.model);
  const projectModel = validModel(project?.routing?.model);
  const fallback = validModel(defaultModel);
  const resolved = taskModel
    ? { model: taskModel, source: 'task' }
    : projectModel
      ? { model: projectModel, source: 'project' }
      : fallback
        ? { model: fallback, source: 'default' }
        : { model: null, source: 'none' };
  const wantsLocal = task?.executionPolicy?.privacy === 'local' || project?.routing?.localOnly === true;
  if (wantsLocal && resolved.model && !localProviders.includes(resolved.model.providerID)) {
    return { model: null, source: resolved.source, refused: `privacy: ${resolved.model.providerID} is not a local provider` };
  }
  return { ...resolved, refused: null };
}
