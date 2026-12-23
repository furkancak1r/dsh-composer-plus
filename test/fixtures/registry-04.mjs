// The workspace registry of dsh 0.4 (dsh-workspace 0.4.0-alpha.1, src/index.ts, entity.ts and environments.ts), as far as
// Composer Plus uses it: a workspace has no `path`; its environment has the folders. Private fields, because dsh's classes
// also fail when a method runs on another `this`.
import { realpathSync, statSync } from 'node:fs';

class Workspace {
  #title; #attached = [];
  constructor(id, title) { this.id = id; this.defaultEnvironmentId = `env-${id}`; this.#title = title; }
  get title() { return this.#title; }
  get sessionIds() { return [...this.#attached]; }
  async attachSession(id) { this.#attached.push(id); }
}

export class Registry04 {
  #entities = new Map(); #environments = new Map(); #made = 0;
  archived = [];
  environments = {
    get: (id) => (this.#environments.has(id) ? { id, resources: this.#environments.get(id) } : undefined),
    mainDirectory: (id) => {
      if (!this.#environments.has(id)) throw new Error(`unknown environment ${id}`);
      return this.#environments.get(id)[0].path;
    },
  };
  get created() { return this.#made; }
  get(id) { return this.#entities.get(id); }
  list() { return [...this.#entities.values()]; }
  async create(path, title) {
    if (!statSync(path).isDirectory()) throw new Error('path is not a directory');
    const real = realpathSync(path);
    return this.list().find((w) => this.environments.mainDirectory(w.defaultEnvironmentId) === real) ?? this.add(real, title);
  }
  async delete(id) {
    const w = this.#entities.get(id);
    if (w !== undefined) this.#environments.delete(w.defaultEnvironmentId);
    return this.#entities.delete(id);
  }
  async archiveSession(id, options) { this.archived.push({ id, options }); }
  /** Test only: a workspace whose folders do not have to exist. The first one is its main directory. */
  add(path, title = path.split('/').at(-1), ...others) {
    const w = new Workspace(`w${++this.#made}`, title);
    this.#entities.set(w.id, w);
    this.#environments.set(w.defaultEnvironmentId, [path, ...others].map((p) => ({ kind: 'dir', path: p })));
    return w;
  }
  /** Test only: the user adds a folder to the workspace. */
  addFolder(id, path) { this.#environments.get(`env-${id}`).push({ kind: 'dir', path }); }
  /** Test only: the environment record goes away, the workspace stays. */
  loseEnvironment(id) { this.#environments.delete(id); }
}
