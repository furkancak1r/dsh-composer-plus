// Dependency graph helpers over plain records { id, status, dependsOn[], estimatedMs? }.
// No graph library: a map and Kahn's algorithm are enough, and they are easy to test.

function edgesOf(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const edges = new Map();
  for (const task of tasks) {
    const deps = [];
    for (const dep of task.dependsOn ?? []) {
      if (dep === task.id) throw new Error(`task ${task.id} depends on itself`);
      // A dependency that is not in the list is kept: an unknown dependency must block,
      // never silently disappear.
      deps.push(dep);
    }
    edges.set(task.id, deps);
  }
  return { byId, edges };
}

/**
 * Find one dependency cycle, or null. Missing dependencies are not a cycle: they are
 * reported by `unknownDependencies` and block readiness. Iterative, so a 10k chain is fine.
 */
export function findCycle(tasks) {
  const { edges } = edgesOf(tasks);
  const color = new Map(); // 1 = on the current path, 2 = done
  for (const start of edges.keys()) {
    if (color.get(start) === 2) continue;
    const path = [start];
    const stack = [{ id: start, next: 0, deps: edges.get(start) }];
    color.set(start, 1);
    while (stack.length) {
      const frame = stack[stack.length - 1];
      if (frame.next >= frame.deps.length) {
        color.set(frame.id, 2);
        stack.pop();
        path.pop();
        continue;
      }
      const dep = frame.deps[frame.next];
      frame.next += 1;
      if (!edges.has(dep)) continue; // a missing dependency has no outgoing edges
      const seen = color.get(dep) ?? 0;
      if (seen === 1) {
        const at = path.indexOf(dep);
        return [...path.slice(at), dep];
      }
      if (seen === 2) continue;
      color.set(dep, 1);
      path.push(dep);
      stack.push({ id: dep, next: 0, deps: edges.get(dep) });
    }
  }
  return null;
}

/** Dependencies that no task in the list provides. */
export function unknownDependencies(tasks) {
  const known = new Set(tasks.map((t) => t.id));
  const missing = [];
  for (const task of tasks) {
    for (const dep of task.dependsOn ?? []) {
      if (!known.has(dep)) missing.push({ task: task.id, dependsOn: dep });
    }
  }
  return missing;
}

/**
 * Tasks whose dependencies are all COMPLETED (or which have no dependencies).
 * Only tasks in `candidateStates` are returned; the default is a task that can start.
 */
export function readyTasks(tasks, candidateStates = ['READY']) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const candidates = new Set(candidateStates);
  return tasks.filter((task) => {
    if (!candidates.has(task.status)) return false;
    return (task.dependsOn ?? []).every((dep) => {
      const other = byId.get(dep);
      return other && other.status === 'COMPLETED';
    });
  });
}

/**
 * Group tasks into waves: wave 1 has no dependencies inside the set, wave N needs only
 * earlier waves. A cycle throws (call findCycle first to report it).
 */
export function dependencyWaves(tasks) {
  const ids = new Set(tasks.map((t) => t.id));
  for (const t of tasks) {
    for (const dep of t.dependsOn ?? []) {
      if (!ids.has(dep)) throw new Error(`unknown dependency ${dep} of ${t.id}`);
    }
  }
  const remaining = new Map(tasks.map((t) => [t.id, new Set((t.dependsOn ?? []).filter((d) => ids.has(d)))]));
  const waves = [];
  const placed = new Set();
  while (remaining.size > 0) {
    const wave = [];
    for (const [id, deps] of remaining) {
      if ([...deps].every((d) => placed.has(d))) wave.push(id);
    }
    if (wave.length === 0) throw new Error('dependency cycle');
    wave.sort();
    waves.push(wave);
    for (const id of wave) {
      placed.add(id);
      remaining.delete(id);
    }
  }
  return waves;
}

/** Longest dependency chain by estimated duration (a task without one counts as 0). Iterative: a 10k chain is fine.
 * Call findCycle first; a cycle raises. */
export function criticalPath(tasks) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const best = new Map(); // id -> { ms, path }, deps already done
  for (const task of tasks) {
    if (best.has(task.id)) continue;
    const stack = [{ id: task.id, phase: 0, deps: null }];
    const onStack = new Set();
    while (stack.length) {
      const frame = stack[stack.length - 1];
      if (best.has(frame.id)) { stack.pop(); continue; }
      if (frame.phase === 0) {
        frame.phase = 1;
        onStack.add(frame.id);
        frame.deps = (byId.get(frame.id)?.dependsOn ?? []).filter((d) => byId.has(d));
        for (const dep of frame.deps) {
          if (best.has(dep)) continue;
          if (onStack.has(dep)) throw new Error('dependency cycle');
          stack.push({ id: dep, phase: 0, deps: null });
        }
        continue;
      }
      let topMs = 0;
      let topPrev = null;
      for (const dep of frame.deps) {
        const sub = best.get(dep);
        if (sub && sub.ms > topMs) { topMs = sub.ms; topPrev = dep; }
      }
      best.set(frame.id, { ms: topMs + (byId.get(frame.id)?.estimatedMs ?? 0), prev: topPrev });
      onStack.delete(frame.id);
      stack.pop();
    }
  }
  let winner = null;
  for (const [id, value] of best) if (winner === null || value.ms > best.get(winner).ms) winner = id;
  const path = [];
  for (let id = winner; id !== null; id = best.get(id).prev) path.push(id);
  path.reverse();
  return { ms: winner === null ? 0 : best.get(winner).ms, path };
}
