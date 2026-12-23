// How the Host modules read dsh's services. No imports from index.js (the architecture test forbids cycles).

/** `target` with the members of `extra` in front. Every other member is the target's own and runs on the target: dsh's
 * classes keep their state in fields of `this`, so an object that only inherits from the target would go stale. */
const over = (target, extra) => new Proxy(target, {
  get(t, key) {
    if (Object.hasOwn(extra, key)) return extra[key];
    const value = Reflect.get(t, key, t);
    return typeof value === 'function' ? value.bind(t) : value;
  },
});

/** dsh's workspace registry whose workspaces have `path` in every dsh. dsh 0.4 removed `Workspace.path`: a workspace names
 * its environment, and the environment's main directory is the folder. It can have more folders: `folders` lists them all
 * (soleFolder, foldersOf). An older registry comes back as it is. Both are read when the workspace is listed, so they stay
 * known after `delete` (dsh drops the environment with the workspace). */
export function workspacesWithPath(registry) {
  if (typeof registry?.environments?.mainDirectory !== 'function') return registry;
  const view = (w) => {
    if (w === undefined || w === null) return w;
    let path; let folders = [];
    try {
      path = registry.environments.mainDirectory(w.defaultEnvironmentId);
      folders = registry.environments.get(w.defaultEnvironmentId).resources.map((r) => r.path);
    } catch { /* its environment is gone */ }
    return over(w, { path, folders });
  };
  return over(registry, {
    list: () => registry.list().map(view),
    get: (id) => view(registry.get(id)),
    create: async (...args) => view(await registry.create(...args)),
  });
}

/** All folders of a workspace: one before dsh 0.4. */
export const foldersOf = (w) => w.folders ?? [w.path];
/** The workspace has no other folder that its removal would take out of dsh. */
export const soleFolder = (w) => foldersOf(w).length === 1;
/** Removes the workspace `w` from dsh when it still has the folder `w.path` and no other. The registry is read again directly
 * before the removal: while the caller waited (git, the disk), the user can add a folder, which the removal would take out
 * too. Answers whether it removed it. */
export async function removeSole(registry, w) {
  const now = registry.list().find((x) => x.id === w.id);
  return now !== undefined && now.path === w.path && soleFolder(now) && (await registry.delete(w.id)) === true;
}

/** `get(name)`: a dsh service, or undefined when this dsh or this profile does not have it. */
export const serviceGetter = (ctx) => (name) => {
  try {
    const service = ctx.get?.(name);
    return name === 'workspaceRegistry' ? workspacesWithPath(service) : service;
  } catch { return undefined; }
};
