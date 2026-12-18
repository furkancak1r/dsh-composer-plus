// GUI part of Composer Plus / PDOS for OpenCode Desktop: a side panel with the PDOS tasks
// (create, detail, transitions, verification), ideas, memory, plans, projects, changes and
// deployments, plus the + menu entries that open it and the assistant chat session. The
// assistant is a real native session opened in the main area (like dsh's Damon chat), not a
// panel tab. Prebuilt CommonJS by design: the host evaluates this one file in every window
// (setup) and in the main process (main), and `@opencode/plugin/gui` is provided by the host
// at runtime, so no bundler or GUI framework dependency is needed in this repo. Render
// returns plain DOM elements; the host mounts JSX.Element values the same way. Everything
// goes through the server part RPC (PDOS_RPC below, a structurally identical copy of the
// token in src/index.mjs; the test fails on drift).
// ponytail: DOM rendering instead of Solid components (no build step); execution records
// (execution.started) are not written yet - the lease lives in transition evidence until the
// executor adapter increment owns execution records.

const TASK_ITEM = {
  type: 'object',
  properties: {
    acceptanceRevision: { type: 'integer', minimum: 0 },
    id: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'string' },
    sessions: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'title', 'status', 'sessions'],
  additionalProperties: false,
};
const TASK_DETAIL = {
  type: 'object',
  properties: {
    acceptanceRevision: { type: 'integer', minimum: 0 },
    id: { type: 'string' },
    title: { type: 'string' },
    description: { type: ['string', 'null'] },
    status: { type: 'string' },
    priority: { type: 'string' },
    projectId: { type: ['string', 'null'] },
    acceptance: { type: 'array', items: { type: 'string' } },
    sessions: { type: 'array', items: { type: 'string' } },
    verificationResult: { type: ['string', 'null'] },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'title', 'description', 'status', 'priority', 'projectId', 'acceptance', 'sessions', 'verificationResult', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};
const IDEA_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    text: { type: 'string' },
    source: { type: 'string' },
    triage: { type: 'string' },
    createdAt: { type: 'number' },
  },
  required: ['id', 'text', 'source', 'triage', 'createdAt'],
  additionalProperties: false,
};
const PLAN_STEP = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    after: { type: 'string' },
    when: { type: 'string' },
    tool: { type: 'string' },
    arguments: { type: 'object' },
  },
  required: ['id', 'after', 'when', 'tool', 'arguments'],
  additionalProperties: false,
};
const FINDING_ITEM = {
  type: 'object',
  properties: {
    kind: { type: 'string' },
    severity: { type: 'string' },
    title: { type: 'string' },
    detail: { type: 'string' },
  },
  required: ['kind', 'severity', 'title', 'detail'],
  additionalProperties: false,
};
const ATTENTION_ITEM = {
  type: 'object',
  properties: {
    taskId: { type: 'string' },
    title: { type: 'string' },
    status: { type: 'string' },
    reason: { type: 'string' },
    since: { type: 'number' },
    createdAt: { type: 'number' },
  },
  required: ['taskId', 'title', 'status', 'reason', 'since', 'createdAt'],
  additionalProperties: false,
};
const MEMORY_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    scope: { type: 'string' },
    text: { type: 'string' },
    source: { type: 'string' },
    projectId: { type: ['string', 'null'] },
    sessionId: { type: ['string', 'null'] },
    staleAt: { type: ['number', 'null'] },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'scope', 'text', 'source', 'projectId', 'sessionId', 'staleAt', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};

const DEPLOYMENT_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    environment: { type: 'string' },
    ref: { type: ['string', 'null'] },
    status: { type: 'string' },
    url: { type: ['string', 'null'] },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'projectId', 'environment', 'ref', 'status', 'url', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};
const SPEC_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    goalId: { type: 'string' },
    version: { type: 'number' },
    requirements: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, ears: { type: 'string' }, priority: { type: 'string' } },
        required: ['id', 'ears', 'priority'],
        additionalProperties: false,
      },
    },
    nonFunctional: { type: 'array', items: { type: 'string' } },
    risks: { type: 'array', items: { type: 'string' } },
    outOfScope: { type: 'array', items: { type: 'string' } },
    estimatedCost: {
      type: ['object', 'null'],
      properties: {
        currency: { type: 'string' },
        min: { type: 'number' },
        max: { type: 'number' },
        note: { type: 'string' },
      },
      additionalProperties: false,
    },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'goalId', 'version', 'requirements', 'nonFunctional', 'risks', 'outOfScope', 'estimatedCost', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};
const GOAL_ITEM = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    projectId: { type: ['string', 'null'] },
    title: { type: 'string' },
    purpose: { type: 'string' },
    status: { type: 'string' },
    revision: { type: 'number' },
    createdAt: { type: 'number' },
    updatedAt: { type: 'number' },
  },
  required: ['id', 'projectId', 'title', 'purpose', 'status', 'revision', 'createdAt', 'updatedAt'],
  additionalProperties: false,
};
const REQUIREMENT_INPUT = {
  type: 'object',
  properties: { id: { type: 'string' }, ears: { type: 'string' }, priority: { type: 'string' } },
  required: ['id', 'ears'],
  additionalProperties: false,
};

const PDOS_RPC = {
  id: 'composer-plus.pdos',
  methods: {
    list: {
      input: { type: 'object', properties: { status: { type: 'string' }, limit: { type: 'number' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          tasks: { type: 'array', items: TASK_ITEM },
        },
        required: ['rev', 'tasks'],
        additionalProperties: false,
      },
    },
    get: {
      input: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
      output: { type: 'object', properties: { task: TASK_DETAIL }, required: ['task'], additionalProperties: false },
    },
    create: {
      input: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          acceptance: { type: 'array', items: { type: 'string' } },
        },
        required: ['title'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
    },
    transition: {
      input: {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          to: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['taskId', 'to'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { taskId: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' } },
        required: ['taskId', 'from', 'to'],
        additionalProperties: false,
      },
    },
    verify: {
      input: {
        type: 'object',
        properties: {
          executionId: { type: 'string' },
          acceptanceRevision: { type: 'integer', minimum: 0 },
          taskId: { type: 'string' },
          result: { type: 'string' },
          checks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                result: { type: 'string' },
                command: { type: 'string' },
                exitCode: { type: 'number' },
              },
              required: ['name', 'result'],
              additionalProperties: false,
            },
          },
        },
        required: ['taskId', 'result', 'checks'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { taskId: { type: 'string' }, result: { type: 'string' } }, required: ['taskId', 'result'], additionalProperties: false },
    },
    ideas: {
      input: { type: 'object', properties: { triage: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          ideas: { type: 'array', items: IDEA_ITEM },
        },
        required: ['rev', 'ideas'],
        additionalProperties: false,
      },
    },
    ideaCapture: {
      input: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          source: { type: 'string' },
        },
        required: ['text'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { ideaId: { type: 'string' } }, required: ['ideaId'], additionalProperties: false },
    },
    ideaTriage: {
      input: {
        type: 'object',
        properties: {
          ideaId: { type: 'string' },
          triage: { type: 'string' },
        },
        required: ['ideaId', 'triage'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { ideaId: { type: 'string' }, triage: { type: 'string' } },
        required: ['ideaId', 'triage'],
        additionalProperties: false,
      },
    },
    memorySuggest: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          suggestions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                why: { type: 'string' },
                global: { type: 'boolean' },
              },
              required: ['text', 'why', 'global'],
              additionalProperties: false,
            },
          },
        },
        required: ['suggestions'],
        additionalProperties: false,
      },
    },
    memoryHistory: {
      input: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          memoryId: { type: 'string' },
          entries: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                at: { type: 'number' },
                scope: { type: ['string', 'null'] },
                text: { type: ['string', 'null'] },
              },
              required: ['type', 'at', 'scope', 'text'],
              additionalProperties: false,
            },
          },
        },
        required: ['memoryId', 'entries'],
        additionalProperties: false,
      },
    },
    memoryExport: {
      input: { type: 'object', additionalProperties: false },
      output: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false },
    },
    memoryList: {
      input: { type: 'object', properties: { scope: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          memories: { type: 'array', items: MEMORY_ITEM },
        },
        required: ['rev', 'memories'],
        additionalProperties: false,
      },
    },
    memoryPut: {
      input: {
        type: 'object',
        properties: {
          scope: { type: 'string' },
          text: { type: 'string' },
          projectId: { type: 'string' },
          sessionId: { type: 'string' },
          source: { type: 'string' },
          staleAt: { type: 'number' },
        },
        required: ['scope', 'text'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
    },
    memoryRemove: {
      input: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
      output: { type: 'object', properties: { memoryId: { type: 'string' } }, required: ['memoryId'], additionalProperties: false },
    },
    today: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          attention: { type: 'array', items: ATTENTION_ITEM },
          ready: { type: 'array', items: ATTENTION_ITEM },
          running: { type: 'array', items: ATTENTION_ITEM },
          doneToday: { type: 'array', items: ATTENTION_ITEM },
        },
        required: ['rev', 'attention', 'ready', 'running', 'doneToday'],
        additionalProperties: false,
      },
    },
    planGet: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
          steps: { type: 'array', items: PLAN_STEP },
        },
        required: ['sessionId', 'steps'],
        additionalProperties: false,
      },
    },
    planClear: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    assistantRegister: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    assistantUnregister: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    featureIdeas: {
      input: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
          directory: { type: 'string' },
          focus: { type: 'string' },
        },
        required: ['sessionId'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          features: {
            type: 'array',
            items: {
              type: 'object',
              properties: { title: { type: 'string' }, why: { type: 'string' } },
              required: ['title', 'why'],
              additionalProperties: false,
            },
          },
        },
        required: ['directory', 'features'],
        additionalProperties: false,
      },
    },
    featureLaterGet: {
      input: { type: 'object', properties: { directory: { type: 'string' } }, required: ['directory'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          ideas: {
            type: 'array',
            items: {
              type: 'object',
              properties: { title: { type: 'string' }, why: { type: 'string' } },
              required: ['title', 'why'],
              additionalProperties: false,
            },
          },
        },
        required: ['directory', 'ideas'],
        additionalProperties: false,
      },
    },
    featureLaterSave: {
      input: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          title: { type: 'string' },
          why: { type: 'string' },
        },
        required: ['directory', 'title'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    featureLaterRemove: {
      input: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          title: { type: 'string' },
        },
        required: ['directory', 'title'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    notify: {
      input: {
        type: 'object',
        properties: {
          body: { type: 'string' },
          title: { type: 'string' },
          attention: { type: 'boolean' },
        },
        required: ['body'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'], additionalProperties: false },
    },
    issueReport: {
      input: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          description: { type: 'string' },
        },
        additionalProperties: false,
      },
      output: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false },
    },
    deploymentRun: {
      input: {
        type: 'object',
        properties: {
          projectId: { type: 'string' },
          environment: { type: 'string' },
          ref: { type: 'string' },
        },
        required: ['projectId', 'environment'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: {
          deploymentId: { type: 'string' },
          ok: { type: 'boolean' },
          outputTail: { type: 'string' },
        },
        required: ['deploymentId', 'ok', 'outputTail'],
        additionalProperties: false,
      },
    },
    deploymentsList: {
      input: { type: 'object', properties: { projectId: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          deployments: { type: 'array', items: DEPLOYMENT_ITEM },
        },
        required: ['rev', 'deployments'],
        additionalProperties: false,
      },
    },
    deploymentUpsert: {
      input: {
        type: 'object',
        properties: {
          projectId: { type: 'string' },
          environment: { type: 'string' },
          ref: { type: 'string' },
          status: { type: 'string' },
          url: { type: 'string' },
        },
        required: ['projectId', 'environment'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { deploymentId: { type: 'string' } }, required: ['deploymentId'], additionalProperties: false },
    },
    rescueBundle: {
      input: { type: 'object', properties: { directory: { type: 'string' } }, additionalProperties: false },
      output: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'], additionalProperties: false },
    },
    ciStatus: {
      input: { type: 'object', properties: { directory: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          available: { type: 'boolean' },
          reason: { type: ['string', 'null'] },
          runs: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                status: { type: 'string' },
                conclusion: { type: 'string' },
                url: { type: 'string' },
                createdAt: { type: 'string' },
              },
              required: ['name', 'status', 'conclusion', 'url', 'createdAt'],
              additionalProperties: false,
            },
          },
        },
        required: ['directory', 'available', 'reason', 'runs'],
        additionalProperties: false,
      },
    },
    maintenanceScan: {
      input: { type: 'object', properties: { directory: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          findings: { type: 'array', items: FINDING_ITEM },
        },
        required: ['directory', 'findings'],
        additionalProperties: false,
      },
    },
    maintenanceTasks: {
      input: { type: 'object', properties: { directory: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          created: { type: 'array', items: { type: 'string' } },
          skipped: { type: 'array', items: { type: 'string' } },
          findings: { type: 'array', items: FINDING_ITEM },
        },
        required: ['created', 'skipped', 'findings'],
        additionalProperties: false,
      },
    },
    mergeReadiness: {
      input: { type: 'object', properties: { directory: { type: 'string' }, sessionId: { type: 'string' } }, additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          directory: { type: 'string' },
          available: { type: 'boolean' },
          reason: { type: ['string', 'null'] },
          branch: { type: ['string', 'null'] },
          changedFiles: { type: 'number' },
          files: { type: 'array', items: { type: 'string' } },
          ahead: { type: 'number' },
          behind: { type: 'number' },
          lastCommit: { type: ['string', 'null'] },
          ci: {
            type: 'object',
            properties: {
              available: { type: 'boolean' },
              reason: { type: ['string', 'null'] },
              title: { type: ['string', 'null'] },
              url: { type: ['string', 'null'] },
              total: { type: 'number' },
              passed: { type: 'number' },
              failed: { type: 'number' },
              pending: { type: 'number' },
            },
            required: ['available', 'reason', 'title', 'url', 'total', 'passed', 'failed', 'pending'],
            additionalProperties: false,
          },
        },
        required: ['directory', 'available', 'reason', 'branch', 'changedFiles', 'files', 'ahead', 'behind', 'lastCommit', 'ci'],
        additionalProperties: false,
      },
    },
    goalUpsert: {
      input: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          projectId: { type: 'string' },
          purpose: { type: 'string' },
          status: { type: 'string' },
        },
        required: ['title'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { goalId: { type: 'string' }, revision: { type: 'number' } },
        required: ['goalId', 'revision'],
        additionalProperties: false,
      },
    },
    goalGet: {
      input: { type: 'object', properties: { goalId: { type: 'string' } }, required: ['goalId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: { goal: { ...GOAL_ITEM, type: ['object', 'null'] } },
        required: ['goal'],
        additionalProperties: false,
      },
    },
    specUpsert: {
      input: {
        type: 'object',
        properties: {
          specId: { type: 'string' },
          goalId: { type: 'string' },
          requirements: { type: 'array', items: REQUIREMENT_INPUT },
          nonFunctional: { type: 'array', items: { type: 'string' } },
          risks: { type: 'array', items: { type: 'string' } },
          outOfScope: { type: 'array', items: { type: 'string' } },
        },
        required: ['goalId', 'requirements'],
        additionalProperties: false,
      },
      output: {
        type: 'object',
        properties: { specId: { type: 'string' }, version: { type: 'number' } },
        required: ['specId', 'version'],
        additionalProperties: false,
      },
    },
    specGet: {
      input: { type: 'object', properties: { specId: { type: 'string' } }, required: ['specId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: { spec: { ...SPEC_ITEM, type: ['object', 'null'] } },
        required: ['spec'],
        additionalProperties: false,
      },
    },
    routing: {
      input: { type: 'object', properties: { taskId: { type: 'string' } }, required: ['taskId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          taskId: { type: 'string' },
          model: {
            type: ['object', 'null'],
            properties: { providerID: { type: 'string' }, id: { type: 'string' } },
            required: ['providerID', 'id'],
            additionalProperties: false,
          },
          source: { type: 'string' },
          refused: { type: ['string', 'null'] },
        },
        required: ['taskId', 'model', 'source', 'refused'],
        additionalProperties: false,
      },
    },
    projectsList: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          projects: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                name: { type: 'string' },
                status: { type: 'string' },
                autonomy: { type: 'number' },
                roots: { type: 'array', items: { type: 'string' } },
              },
              required: ['id', 'name', 'status', 'autonomy', 'roots'],
              additionalProperties: false,
            },
          },
        },
        required: ['rev', 'projects'],
        additionalProperties: false,
      },
    },
    projectUpsert: {
      input: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          roots: { type: 'array', items: { type: 'string' } },
          autonomy: { type: 'number' },
        },
        required: ['name'],
        additionalProperties: false,
      },
      output: { type: 'object', properties: { projectId: { type: 'string' } }, required: ['projectId'], additionalProperties: false },
    },
    contextBreakdown: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
          totalItems: { type: 'number' },
          compactions: { type: 'number' },
          inputTokens: { type: 'number' },
          outputTokens: { type: 'number' },
          cost: { type: 'number' },
          byType: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                count: { type: 'number' },
                inputTokens: { type: 'number' },
                outputTokens: { type: 'number' },
                cost: { type: 'number' },
              },
              required: ['type', 'count', 'inputTokens', 'outputTokens', 'cost'],
              additionalProperties: false,
            },
          },
        },
        required: ['sessionId', 'totalItems', 'compactions', 'inputTokens', 'outputTokens', 'cost', 'byType'],
        additionalProperties: false,
      },
    },
    usage: {
      input: { type: 'object', properties: { sessionId: { type: 'string' } }, required: ['sessionId'], additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          sessionId: { type: 'string' },
          steps: { type: 'number' },
          inputTokens: { type: 'number' },
          outputTokens: { type: 'number' },
          cost: { type: 'number' },
        },
        required: ['sessionId', 'steps', 'inputTokens', 'outputTokens', 'cost'],
        additionalProperties: false,
      },
    },
    doctor: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          tasks: { type: 'number' },
          projects: { type: 'number' },
          ideas: { type: 'number' },
          memories: { type: 'number' },
          executions: { type: 'number' },
          snapshotOk: { type: 'boolean' },
          attention: { type: 'number' },
          staleMemories: { type: 'number' },
          expiredLeases: { type: 'number' },
          instanceId: { type: 'string' },
          platform: { type: 'string' },
        },
        required: ['rev', 'tasks', 'projects', 'ideas', 'memories', 'executions', 'snapshotOk', 'attention', 'staleMemories', 'expiredLeases', 'instanceId', 'platform'],
        additionalProperties: false,
      },
    },
    backup: {
      input: { type: 'object', additionalProperties: false },
      output: { type: 'object', properties: { path: { type: ['string', 'null'] } }, required: ['path'], additionalProperties: false },
    },
    status: {
      input: { type: 'object', additionalProperties: false },
      output: {
        type: 'object',
        properties: {
          rev: { type: 'number' },
          tasks: { type: 'number' },
          projects: { type: 'number' },
          ideas: { type: 'number' },
          memories: { type: 'number' },
          instanceId: { type: 'string' },
          platform: { type: 'string' },
        },
        required: ['rev', 'tasks', 'ideas', 'memories', 'instanceId', 'platform'],
        additionalProperties: false,
      },
    },
  },
  events: {},
};

// Curated panel actions: every target is a valid edge in the core state machine. RUNNING is
// offered where the edge exists; the server part attaches a fresh lease as transition
// evidence (see leaseFor in src/index.mjs), so panels and tools share one fencing rule.
// COMPLETED is added only for a VERIFYING task with a stored PASS.
const ACTIONS = {
  IDEA: ['BACKLOG', 'ARCHIVED'],
  BACKLOG: ['READY', 'IDEA'],
  READY: ['RUNNING', 'BACKLOG', 'BLOCKED', 'CANCELLED'],
  PLANNING: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_DEPENDENCY: ['READY', 'BLOCKED', 'CANCELLED'],
  WAITING_RESOURCE: ['READY', 'BLOCKED', 'CANCELLED'],
  RUNNING: ['VERIFYING', 'PAUSED', 'WAITING_USER'],
  PAUSED: ['RUNNING', 'BLOCKED', 'CANCELLED'],
  WAITING_USER: ['RUNNING', 'PAUSED', 'CANCELLED'],
  WAITING_APPROVAL: ['RUNNING', 'PAUSED', 'BLOCKED', 'CANCELLED'],
  BLOCKED: ['READY', 'CANCELLED'],
  VERIFYING: ['NEEDS_REVISION'],
  NEEDS_REVISION: ['READY'],
  COMPLETED: ['ARCHIVED'],
  FAILED: ['READY', 'ARCHIVED'],
  CANCELLED: ['ARCHIVED'],
  ARCHIVED: [],
};
const VERIFIABLE = ['RUNNING', 'VERIFYING', 'WAITING_USER'];

function el(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}


// Clickable affordance: host CSS resets bare <button>s to plain text, so every button and
// input the panel creates gets explicit chrome (border, padding, radius, pointer cursor).
function btn(label) {
  const node = el('button', label);
  node.setAttribute?.('type', 'button');
  node.style.padding = '4px 10px';
  node.style.margin = '2px 0';
  node.style.borderRadius = '6px';
  node.style.border = '1px solid rgba(127,127,127,0.45)';
  node.style.background = 'transparent';
  node.style.color = 'inherit';
  node.style.cursor = 'pointer';
  node.style.whiteSpace = 'nowrap';
  node.style.flex = 'none';
  node.style.lineHeight = '1.4';
  node.onmouseenter = () => {
    node._hoverBg = node.style.background;
    node.style.background = 'rgba(127,127,127,0.18)';
  };
  node.onmouseleave = () => { node.style.background = node._hoverBg ?? 'transparent'; };
  node.onfocus = () => { node.style.outline = '1px solid rgba(127,127,127,0.85)'; };
  node.onblur = () => { node.style.outline = ''; };
  return node;
}

// Enter in an input triggers its paired button (the panel has no form element).
function wireEnter(input, button) {
  if (typeof input?.addEventListener !== 'function') return;
  input.addEventListener('keydown', (event) => {
    if (event?.key === 'Enter') {
      event.preventDefault?.();
      button?.onclick?.();
    }
  });
}

// Icon-only action button (symbol text + tooltip/aria-label for clarity).
function iconBtn(symbol, label) {
  const node = btn(symbol);
  node.title = label;
  node.setAttribute?.('aria-label', label);
  node.style.minWidth = '34px';
  node.style.flex = 'none';
  node.style.lineHeight = '1';
  return node;
}

function inp(placeholder) {
  const node = el('input');
  if (placeholder) {
    node.placeholder = placeholder;
    node.setAttribute?.('aria-label', placeholder);
  }
  node.style.padding = '5px 8px';
  node.style.margin = '2px 4px 2px 0';
  node.style.borderRadius = '6px';
  node.style.border = '1px solid rgba(127,127,127,0.45)';
  node.style.background = 'transparent';
  node.style.color = 'inherit';
  node.style.flex = '1';
  node.style.minWidth = '0';
  return node;
}

function clear(node) {
  if (typeof node.replaceChildren === 'function') node.replaceChildren();
  else node.textContent = '';
}

const STATUS_TR = {
  IDEA: 'Fikir', BACKLOG: 'Bekliyor', READY: 'Hazır', PLANNING: 'Planlanıyor',
  WAITING_DEPENDENCY: 'Bağımlılık bekliyor', WAITING_RESOURCE: 'Kaynak bekliyor',
  RUNNING: 'Çalışıyor', PAUSED: 'Duraklatıldı', WAITING_USER: 'Sizden yanıt bekliyor',
  WAITING_APPROVAL: 'Onay bekliyor', BLOCKED: 'Tıkandı', VERIFYING: 'Doğrulanıyor',
  NEEDS_REVISION: 'Düzeltme gerekli', COMPLETED: 'Tamamlandı', FAILED: 'Başarısız',
  CANCELLED: 'İptal edildi', ARCHIVED: 'Arşivlendi',
};
const statusTr = (status) => STATUS_TR[status] ?? status;
const TRIAGE_TR = { NEW: 'Yeni', ACCEPTED: 'Kabul et', DEFERRED: 'Ertele', ARCHIVED: 'Arşivle' };
const DEPLOY_TR = { PENDING: 'Bekliyor', ACTIVE: 'Aktif', SUCCEEDED: 'Başarılı', FAILED: 'Başarısız', CANCELLED: 'İptal edildi' };
const SCOPE_TR = { global: 'genel', project: 'proje', chat: 'sohbet' };

function sectionHeading(text, icon) {
  const node = el('div', icon ? `${icon} ${text}` : text);
  node.setAttribute?.('role', 'heading');
  node.setAttribute?.('aria-level', '2');
  node.style.fontWeight = '600';
  node.style.fontSize = '13px';
  node.style.marginTop = '16px';
  node.style.marginBottom = '6px';
  return node;
}

// Muted empty-state line (like dsh's .cpd-empty).
function emptyLine(text) {
  const node = el('div', text);
  node.style.marginTop = '8px';
  node.style.fontSize = '12px';
  node.style.opacity = '0.75';
  return node;
}

// The assistant session id, created lazily on first open and reused afterwards.
let assistantSessionID = null;

// Open the assistant as a real chat session in the main area (like dsh's Damon chat):
// create it once, register it server-side (assistantFree gate), then focus its shell tab.
async function openAssistantChat(ctx) {
  if (!assistantSessionID) {
    const created = await ctx.client.session.create({ title: 'Asistanım' });
    assistantSessionID = created?.id ?? created?.sessionID ?? null;
    if (assistantSessionID) {
      try { await ctx.client.rpc(PDOS_RPC).assistantRegister({ sessionId: assistantSessionID }); } catch { /* registration is best-effort */ }
    }
  }
  if (!assistantSessionID) throw new Error('Asistan oturumu oluşturulamadı');
  const server = ctx.sessions?.current?.()?.server?.id ?? ctx.sessions?.list?.()?.[0]?.server?.id;
  if (typeof ctx.tabs?.open === 'function' && server) {
    ctx.tabs.open({ server: String(server), id: assistantSessionID }, { focus: true });
    return;
  }
  try { ctx.toast?.show?.({ message: 'Asistan oturumu hazır: sohbet listesinden açabilirsiniz.', variant: 'info' }); } catch { /* best-effort */ }
}

function renderPanel(ctx, props) {
  const rpc = () => ctx.client.rpc(PDOS_RPC);
  const root = el('div');
  root.style.padding = '12px';
  root.style.height = '100%';
  root.style.overflowY = 'auto';
  root.style.boxSizing = 'border-box';

  const headingRow = el('div');
  headingRow.style.display = 'flex';
  headingRow.style.alignItems = 'center';
  headingRow.style.gap = '8px';
  const mainHeading = sectionHeading('Görevlerim', '☰');
  mainHeading.style.marginTop = '0';
  mainHeading.style.marginBottom = '0';
  mainHeading.style.fontSize = '15px';
  headingRow.appendChild(mainHeading);
  const assistantButton = iconBtn('💬', 'Asistanım');
  assistantButton.style.marginLeft = 'auto';
  assistantButton.onclick = () => { void openAssistantChat(ctx).catch((error) => showError(error)); };
  headingRow.appendChild(assistantButton);
  root.appendChild(headingRow);

  const errorLine = el('div', '');
  errorLine.style.color = 'red';
  errorLine.setAttribute?.('role', 'alert');
  root.appendChild(errorLine);
  const taskTogglers = new Map();

  // Internal tabs: one host panel tab, segmented nav inside it. switching only toggles the
  // wrapper display, so every section keeps its data and refresh() fills all of them anyway.
  const tabPanels = {
    today: el('div'),
    tasks: el('div'),
    ideas: el('div'),
    projects: el('div'),
    suggestions: el('div'),
  };
  for (const [key, panel] of Object.entries(tabPanels)) {
    panel.tabId = key;
    panel.setAttribute?.('data-tab', key);
  }
  const nav = el('div');
  nav.style.display = 'flex';
  nav.style.flexWrap = 'wrap';
  nav.style.gap = '4px';
  nav.style.marginTop = '10px';
  const navButtons = new Map();
  for (const tab of [
    { id: 'today', label: '◉ Bugün' },
    { id: 'tasks', label: '☑ Görevler' },
    { id: 'ideas', label: '★ Fikirler' },
    { id: 'projects', label: '⌂ Projeler' },
    { id: 'suggestions', label: '✦ Öneriler' },
  ]) {
    const button = btn(tab.label);
    button.title = tab.label;
    button.onclick = () => switchTab(tab.id);
    navButtons.set(tab.id, button);
    nav.appendChild(button);
  }
  root.appendChild(nav);
  for (const panel of Object.values(tabPanels)) root.appendChild(panel);

  function switchTab(id) {
    for (const [key, panel] of Object.entries(tabPanels)) {
      panel.style.display = key === id ? '' : 'none';
    }
    for (const [key, button] of navButtons) {
      const active = key === id;
      button.style.fontWeight = active ? '600' : '400';
      button.style.background = active ? 'rgba(127,127,127,0.22)' : 'transparent';
      button.style.borderColor = active ? 'rgba(127,127,127,0.9)' : 'rgba(127,127,127,0.45)';
      button.setAttribute?.('aria-pressed', active ? 'true' : 'false');
    }
  }
  switchTab('today');

  const todayCard = el('div');
  todayCard.style.border = '1px solid rgba(127,127,127,0.35)';
  todayCard.style.borderRadius = '10px';
  todayCard.style.padding = '10px 12px';
  todayCard.style.marginTop = '12px';
  todayCard.style.fontSize = '13px';
  const todayHead = el('div');
  todayHead.style.display = 'flex';
  todayHead.style.alignItems = 'center';
  todayHead.style.gap = '10px';
  const todayTitle = el('span', '◉ Bugün');
  todayTitle.style.fontWeight = '600';
  todayHead.appendChild(todayTitle);
  const todayCounts = el('span', '');
  todayCounts.setAttribute?.('role', 'status');
  todayCounts.style.opacity = '0.75';
  todayCounts.style.fontSize = '12px';
  todayHead.appendChild(todayCounts);
  const refreshButton = iconBtn('⟳', 'Yenile');
  refreshButton.style.marginLeft = 'auto';
  todayHead.appendChild(refreshButton);
  todayCard.appendChild(todayHead);
  const todayBox = el('div');
  todayCard.appendChild(todayBox);
  tabPanels.today.appendChild(todayCard);

  const newTaskRow = el('div');
  newTaskRow.style.display = 'flex';
  newTaskRow.style.alignItems = 'center';
  newTaskRow.style.gap = '4px';
  const taskInput = inp('Yeni görev başlığı');
  newTaskRow.appendChild(taskInput);
  const taskButton = btn('Görev ekle');
  newTaskRow.appendChild(taskButton);
  newTaskRow.style.marginTop = '10px';
  tabPanels.tasks.appendChild(newTaskRow);

  const tasksBox = el('div');
  tabPanels.tasks.appendChild(tasksBox);

  tabPanels.ideas.appendChild(sectionHeading('Fikirler', '★'));

  const newIdeaRow = el('div');
  newIdeaRow.style.display = 'flex';
  newIdeaRow.style.alignItems = 'center';
  newIdeaRow.style.gap = '4px';
  const ideaInput = inp('Yeni fikir');
  newIdeaRow.appendChild(ideaInput);
  const ideaButton = btn('Fikir ekle');
  newIdeaRow.appendChild(ideaButton);
  tabPanels.ideas.appendChild(newIdeaRow);

  const ideasBox = el('div');
  tabPanels.ideas.appendChild(ideasBox);

  tabPanels.ideas.appendChild(sectionHeading('Bellek', '✎'));

  const newMemoryRow = el('div');
  newMemoryRow.style.display = 'flex';
  newMemoryRow.style.alignItems = 'center';
  newMemoryRow.style.gap = '4px';
  const memoryInput = inp('Yeni bellek (genel)');
  newMemoryRow.appendChild(memoryInput);
  const memoryButton = btn('Bellek ekle');
  newMemoryRow.appendChild(memoryButton);
  tabPanels.ideas.appendChild(newMemoryRow);

  const memoriesBox = el('div');
  tabPanels.ideas.appendChild(memoriesBox);

  const suggestButton = btn('Bu sohbetten öner');
  suggestButton.style.marginTop = '8px';
  tabPanels.ideas.appendChild(suggestButton);
  const suggestionsBox = el('div');
  tabPanels.ideas.appendChild(suggestionsBox);
  suggestButton.onclick = async () => {
    const sessionID = props?.session?.id;
    if (!sessionID) {
      showError(new Error('önce bir oturum açın'));
      return;
    }
    try {
      showError(null);
      const { suggestions } = await rpc().memorySuggest({ sessionId: sessionID });
      clear(suggestionsBox);
      if (!suggestions?.length) {
        suggestionsBox.appendChild(emptyLine('Bellek önerisi yok.'));
        return;
      }
      for (const suggestion of suggestions) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '8px';
        const label = el('span', `${suggestion.text} — ${suggestion.why}`);
        label.style.flex = '1';
        label.style.minWidth = '0';
        label.style.overflowWrap = 'anywhere';
        row.appendChild(label);
        const accept = iconBtn('✓', 'Kabul et');
        accept.onclick = () => act(async () => {
          await rpc().memoryPut({ scope: suggestion.global ? 'global' : 'project', text: suggestion.text });
          row.textContent = '';
        });
        row.appendChild(accept);
        const reject = iconBtn('✕', 'Reddet');
        reject.onclick = () => { row.textContent = ''; };
        row.appendChild(reject);
        suggestionsBox.appendChild(row);
      }
    } catch (error) {
      showError(error);
    }
  };

  tabPanels.tasks.appendChild(sectionHeading('Planlanan adımlar', '▶'));
  const planBox = el('div');
  tabPanels.tasks.appendChild(planBox);

  tabPanels.projects.appendChild(sectionHeading('Projeler', '⌂'));
  const projectRow = el('div');
  projectRow.style.display = 'flex';
  projectRow.style.alignItems = 'center';
  projectRow.style.gap = '4px';
  const projectInput = inp('Yeni proje adı');
  projectRow.appendChild(projectInput);
  const projectButton = btn('Proje ekle');
  projectRow.appendChild(projectButton);
  tabPanels.projects.appendChild(projectRow);
  const projectsBox = el('div');
  tabPanels.projects.appendChild(projectsBox);

  tabPanels.projects.appendChild(sectionHeading('Değişiklikler', '◆'));
  const changesBox = el('div');
  tabPanels.projects.appendChild(changesBox);

  tabPanels.projects.appendChild(sectionHeading('Dağıtımlar', '⚑'));
  const deployRow = el('div');
  deployRow.style.display = 'flex';
  deployRow.style.alignItems = 'center';
  deployRow.style.gap = '4px';
  const envInput = inp('Ortam');
  envInput.style.flex = '1.3';
  deployRow.appendChild(envInput);
  const refInput = inp('Dal, sürüm ya da etiket (isteğe bağlı)');
  refInput.style.flex = '0.9';
  deployRow.appendChild(refInput);
  const deployButton = btn('Dağıtım kaydet');
  deployRow.appendChild(deployButton);
  tabPanels.projects.appendChild(deployRow);
  const deploymentsBox = el('div');
  tabPanels.projects.appendChild(deploymentsBox);

  tabPanels.suggestions.appendChild(sectionHeading('Özellik fikirleri', '✦'));
  const featureRow = el('div');
  featureRow.style.display = 'flex';
  featureRow.style.alignItems = 'center';
  featureRow.style.gap = '4px';
  const focusInput = inp('Odak konusu (isteğe bağlı)');
  featureRow.appendChild(focusInput);
  const featureSuggestButton = btn('Öneri al');
  featureRow.appendChild(featureSuggestButton);
  tabPanels.suggestions.appendChild(featureRow);
  const featuresBox = el('div');
  tabPanels.suggestions.appendChild(featuresBox);
  tabPanels.suggestions.appendChild(sectionHeading('Sonra', '▽'));
  const laterBox = el('div');
  tabPanels.suggestions.appendChild(laterBox);

  const leaseNote = el('div', 'Çalışan görevler korunur; süresi dolan görevler sistem tarafından kurtarılır.');
  leaseNote.style.marginTop = '16px';
  leaseNote.style.fontSize = '12px';
  leaseNote.style.opacity = '0.75';
  tabPanels.tasks.appendChild(leaseNote);

  const showError = (error) => {
    errorLine.textContent = error ? `Kullanılamıyor: ${error?.message ?? error}` : '';
  };

  const projectForSession = (projects) => {
    const directory = props?.session?.directory;
    if (!directory) return null;
    return (projects ?? []).find((project) => (project.roots ?? []).some((root) => root === directory || directory.startsWith(`${root}/`))) ?? null;
  };

  const refresh = async () => {
    const settled = await Promise.allSettled([rpc().list({ limit: 50 }), rpc().ideas({}), rpc().memoryList({}), rpc().today({}), rpc().projectsList({}), rpc().mergeReadiness({ directory: props?.session?.directory ?? '' }), rpc().deploymentsList({})]);
    const failed = settled.find((entry) => entry.status === 'rejected');
    showError(failed ? failed.reason : null);
    const value = (index) => (settled[index].status === 'fulfilled' ? settled[index].value : undefined);
    renderToday(value(3));
    renderTasks(value(0)?.tasks ?? []);
    renderIdeas(value(1)?.ideas ?? []);
    renderMemories(value(2)?.memories ?? []);
    renderProjects(value(4)?.projects ?? []);
    renderChanges(value(5));
    renderDeployments(value(6)?.deployments ?? [], value(4)?.projects ?? []);
    await renderPlanSteps();
    await renderLater();
  };

  const act = async (run) => {
    try {
      showError(null);
      await run();
      await refresh();
    } catch (error) {
      showError(error);
    }
  };

  function renderToday(today) {
    clear(todayBox);
    const attention = today?.attention ?? [];
    const ready = today?.ready ?? [];
    const running = today?.running ?? [];
    const doneToday = today?.doneToday ?? [];
    const runningCount = running.length + attention.filter((item) => item.status === 'VERIFYING').length;
    todayCounts.textContent = `${attention.length} sizi bekliyor · ${runningCount} çalışıyor`;
    const groups = [
      { label: 'Sizi bekliyor', icon: '●', items: attention },
      { label: 'Hazır', icon: '▶', items: ready },
      { label: 'Çalışıyor', icon: '◐', items: running },
      { label: 'Bugün bitti', icon: '✓', items: doneToday },
    ];
    if (!groups.some((group) => group.items.length)) {
      todayBox.appendChild(emptyLine('Sizi bekleyen bir şey yok.'));
      return;
    }
    for (const group of groups) {
      if (!group.items.length) continue;
      const groupTitle = el('div', `${group.icon} ${group.label}`);
      groupTitle.style.marginTop = '10px';
      groupTitle.style.marginBottom = '4px';
      groupTitle.style.fontSize = '11px';
      groupTitle.style.fontWeight = '600';
      groupTitle.style.letterSpacing = '0.04em';
      groupTitle.style.opacity = '0.75';
      todayBox.appendChild(groupTitle);
      for (const item of group.items) {
        const row = btn('');
        row.style.display = 'flex';
        row.style.width = '100%';
        row.style.alignItems = 'center';
        row.style.gap = '8px';
        row.style.margin = '2px 0';
        row.style.border = 'none';
        row.style.padding = '5px 8px';
        row.style.textAlign = 'left';
        row.style.boxSizing = 'border-box';
        const title = el('span', item.title);
        title.style.flex = '1';
        title.style.minWidth = '0';
        title.style.overflow = 'hidden';
        title.style.textOverflow = 'ellipsis';
        title.style.whiteSpace = 'nowrap';
        row.appendChild(title);
        const chip = el('span', statusTr(item.status));
        chip.style.flex = 'none';
        chip.style.fontSize = '11px';
        chip.style.padding = '1px 6px';
        chip.style.border = '1px solid rgba(127,127,127,0.45)';
        chip.style.borderRadius = '999px';
        chip.style.opacity = '0.85';
        row.appendChild(chip);
        row.title = `${item.title} — ${statusTr(item.status)}`;
        row.onclick = () => { switchTab('tasks'); taskTogglers.get(item.taskId)?.(); };
        todayBox.appendChild(row);
      }
    }
  }

  function renderTasks(tasks) {
    clear(tasksBox);
    taskTogglers.clear();
    if (tasks.length === 0) {
      tasksBox.appendChild(emptyLine('Henüz görev yok.'));
      return;
    }
    for (const task of tasks) {
      const row = el('div');
      row.style.marginTop = '10px';
      row.style.border = '1px solid rgba(127,127,127,0.35)';
      row.style.borderRadius = '10px';
      row.style.padding = '8px 10px';
      const titleButton = btn(task.title);
      titleButton.style.fontWeight = '600';
      titleButton.style.border = 'none';
      titleButton.style.padding = '2px 4px';
      titleButton.style.textAlign = 'left';
      titleButton.style.flex = '1';
      titleButton.style.minWidth = '0';
      titleButton.style.whiteSpace = 'normal';
      titleButton.style.overflowWrap = 'anywhere';
      titleButton.title = 'Ayrıntıyı göster/gizle';
      const headerRow = el('div');
      headerRow.style.display = 'flex';
      headerRow.style.alignItems = 'center';
      headerRow.style.gap = '4px';
      headerRow.style.flexWrap = 'wrap';
      headerRow.appendChild(titleButton);
      headerRow.appendChild(el('span', ` — ${statusTr(task.status)}`));
      const actionsRow = el('div');
      actionsRow.style.marginLeft = 'auto';
      actionsRow.style.display = 'flex';
      actionsRow.style.flexWrap = 'wrap';
      headerRow.appendChild(actionsRow);
      row.appendChild(headerRow);
      const detail = el('div', '');
      detail.style.marginTop = '6px';
      detail.style.overflowWrap = 'anywhere';
      titleButton.onclick = async () => {
        if (detail.textContent) {
          detail.textContent = '';
          titleButton.setAttribute?.('aria-expanded', 'false');
          return;
        }
        try {
          showError(null);
          const { task: full } = await rpc().get({ taskId: task.id });
          const lines = [
            full.description || '(açıklama yok)',
            `Öncelik ${full.priority} · Doğrulama ${full.verificationResult ?? 'yok'}`,
            full.acceptance?.length ? `Kabul ölçütleri: ${full.acceptance.join('; ')}` : 'Kabul ölçütü yok',
            full.sessions?.length ? `Oturumlar: ${full.sessions.join(', ')}` : 'Oturum yok',
            full.id,
          ];
          detail.textContent = lines.join('\n');
          detail.style.whiteSpace = 'pre-line';
          titleButton.setAttribute?.('aria-expanded', 'true');
        } catch (error) {
          showError(error);
        }
      };
      taskTogglers.set(task.id, titleButton.onclick);
      row.appendChild(detail);
      const actions = [...(ACTIONS[task.status] ?? [])];
      if (task.status === 'VERIFYING' && task.verificationResult === 'PASS') actions.push('COMPLETED');
      for (const to of actions) {
        const button = btn(statusTr(to));
        button.onclick = () => act(() => rpc().transition({ taskId: task.id, to }));
        actionsRow.appendChild(button);
      }
      if (VERIFIABLE.includes(task.status)) {
        const verifyButton = btn('Doğrula');
        verifyButton.onclick = () => act(() => rpc().verify({
          taskId: task.id,
          acceptanceRevision: task.acceptanceRevision ?? 0,
          result: 'PASS',
          checks: [{ name: 'panel check', result: 'PASS' }],
        }));
        actionsRow.appendChild(verifyButton);
      }
      tasksBox.appendChild(row);
    }
  }

  function renderIdeas(ideas) {
    clear(ideasBox);
    if (ideas.length === 0) {
      ideasBox.appendChild(emptyLine('Henüz fikir yok.'));
      return;
    }
    for (const idea of ideas) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      row.style.flexWrap = 'nowrap';
      const label = el('span', `${idea.text} — ${TRIAGE_TR[idea.triage] ?? idea.triage}`);
      label.style.flex = '1';
      label.style.minWidth = '0';
      label.style.overflowWrap = 'anywhere';
      row.appendChild(label);
      if (idea.triage === 'NEW') {
        for (const triage of ['ACCEPTED', 'DEFERRED', 'ARCHIVED']) {
          const button = btn(TRIAGE_TR[triage] ?? triage);
          button.onclick = () => act(() => rpc().ideaTriage({ ideaId: idea.id, triage }));
          row.appendChild(button);
        }
      }
      ideasBox.appendChild(row);
    }
  }

  async function renderPlanSteps() {
    clear(planBox);
    const sessionID = props?.session?.id;
    if (!sessionID) {
      planBox.appendChild(emptyLine('Planlanan adımları görmek için bir oturum açın.'));
      return;
    }
    try {
      const { steps } = await rpc().planGet({ sessionId: sessionID });
      if (!steps?.length) {
        planBox.appendChild(emptyLine('Bu oturum için planlanmış adım yok.'));
        return;
      }
      for (const step of steps) {
        const line = el('div', `- [ ] ${step.id} (sonra ${step.after} · koşul ${step.when}): ${step.tool} ${JSON.stringify(step.arguments)}`);
        line.style.marginTop = '4px';
        line.style.overflowWrap = 'anywhere';
        planBox.appendChild(line);
      }
    } catch (error) {
      showError(error);
    }
  }

  function renderChanges(report) {
    clear(changesBox);
    if (!report?.available) {
      changesBox.appendChild(emptyLine(`Git: ${report?.reason ?? 'kullanılamıyor'}`));
      return;
    }
    const aheadBehind = [report.ahead ? `${report.ahead} ileride` : '', report.behind ? `${report.behind} geride` : ''].filter(Boolean).join(', ');
    changesBox.appendChild(el('div', `${report.branch ?? '(ayrık HEAD)'} · ${report.changedFiles} değişen dosya${aheadBehind ? ` · ${aheadBehind}` : ''}`));
    for (const file of report.files ?? []) changesBox.appendChild(el('div', file));
    if (report.lastCommit) changesBox.appendChild(el('div', report.lastCommit));
  }

  function renderDeployments(deployments, projects) {
    clear(deploymentsBox);
    const project = projectForSession(projects);
    if (!project) {
      deploymentsBox.appendChild(emptyLine('Bu dizinle eşleşen proje yok.'));
      return;
    }
    const own = deployments.filter((entry) => entry.projectId === project.id);
    if (!own.length) {
      deploymentsBox.appendChild(emptyLine('Kayıtlı dağıtım yok.'));
      return;
    }
    for (const entry of own) {
      deploymentsBox.appendChild(el('div', `${entry.environment} · ${DEPLOY_TR[entry.status] ?? entry.status}${entry.ref ? ` · ${entry.ref}` : ''}`));
    }
  }

  deployButton.onclick = () => {
    const environment = String(envInput.value ?? '').trim();
    if (!environment) { envInput.focus?.(); return; }
    act(async () => {
      const { projects } = await rpc().projectsList({});
      const project = projectForSession(projects ?? []);
      if (!project) throw new Error('bu dizinle eşleşen proje yok - yukarıdan ekleyin');
      const ref = String(refInput.value ?? '').trim();
      await rpc().deploymentUpsert({ projectId: project.id, environment, ...(ref ? { ref } : {}) });
      envInput.value = '';
      refInput.value = '';
      const refreshed = await rpc().deploymentsList({});
      renderDeployments(refreshed?.deployments ?? [], projects ?? []);
    });
  };

  function renderProjects(projects) {
    clear(projectsBox);
    if (!projects.length) {
      projectsBox.appendChild(emptyLine('Henüz proje yok.'));
      return;
    }
    for (const project of projects) {
      projectsBox.appendChild(el('div', `${project.name} — ${statusTr(project.status)} · otomatik başlatma: ${project.autonomy >= 3 ? 'açık' : 'kapalı'}`));
    }
  }

  projectButton.onclick = () => {
    const name = String(projectInput.value ?? '').trim();
    if (!name) { projectInput.focus?.(); return; }
    const directory = props?.session?.directory;
    act(async () => {
      await rpc().projectUpsert({ name, ...(directory ? { roots: [directory] } : {}) });
      projectInput.value = '';
      const { projects } = await rpc().projectsList({});
      renderProjects(projects ?? []);
    });
  };

  function renderMemories(memories) {
    clear(memoriesBox);
    if (memories.length === 0) {
      memoriesBox.appendChild(emptyLine('Henüz bellek yok.'));
      return;
    }
    for (const memory of memories) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '8px';
      const label = el('span', `${memory.text} — ${SCOPE_TR[memory.scope] ?? memory.scope}`);
      label.style.flex = '1';
      label.style.minWidth = '0';
      label.style.overflowWrap = 'anywhere';
      row.appendChild(label);
      const button = iconBtn('✕', 'Sil');
      button.onclick = () => act(() => rpc().memoryRemove({ memoryId: memory.id }));
      row.appendChild(button);
      memoriesBox.appendChild(row);
    }
  }

  const startIdea = async (idea, plan) => {
    const created = await ctx.client.session.create({ title: plan ? `Plan: ${idea.title}` : idea.title });
    const sessionID = created?.id ?? created?.sessionID;
    if (!sessionID) throw new Error('yeni oturum oluşturulamadı');
    await ctx.client.session.prompt({
      sessionID,
      text: plan
        ? `Plan mode: plan how to implement this feature idea. Do not implement yet; end with a step-by-step plan and the checks to run.\n\n${idea.title}\nWhy: ${idea.why}`
        : `Implement this feature idea (usual approvals apply):\n\n${idea.title}\nWhy: ${idea.why}`,
    });
  };

  async function renderLater() {
    clear(laterBox);
    const directory = props?.session?.directory;
    if (!directory) {
      laterBox.appendChild(emptyLine('Sonraki fikirleri görmek için bir oturum açın.'));
      return;
    }
    try {
      const { ideas } = await rpc().featureLaterGet({ directory });
      if (!ideas?.length) {
        laterBox.appendChild(emptyLine('Kayıtlı fikir yok.'));
        return;
      }
      for (const idea of ideas) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '8px';
        row.style.flexWrap = 'nowrap';
        const label = el('span', `${idea.title} — ${idea.why}`);
        label.style.flex = '1';
        label.style.minWidth = '0';
        label.style.overflowWrap = 'anywhere';
        row.appendChild(label);
        const planButton = iconBtn('✎', 'Planla');
        planButton.onclick = () => act(async () => { await startIdea(idea, true); await rpc().featureLaterRemove({ directory, title: idea.title }); await renderLater(); });
        row.appendChild(planButton);
        const buildButton = iconBtn('▶', 'Yap');
        buildButton.onclick = () => act(async () => { await startIdea(idea, false); await rpc().featureLaterRemove({ directory, title: idea.title }); await renderLater(); });
        row.appendChild(buildButton);
        const removeButton = iconBtn('✕', 'Kaldır');
        removeButton.onclick = () => act(async () => { await rpc().featureLaterRemove({ directory, title: idea.title }); await renderLater(); });
        row.appendChild(removeButton);
        laterBox.appendChild(row);
      }
    } catch (error) {
      showError(error);
    }
  }

  featureSuggestButton.onclick = async () => {
    const sessionID = props?.session?.id;
    const directory = props?.session?.directory;
    if (!sessionID || !directory) {
      showError(new Error('önce bir oturum açın'));
      return;
    }
    try {
      showError(null);
      clear(featuresBox);
      const focus = String(focusInput.value ?? '').trim();
      const { features } = await rpc().featureIdeas({ sessionId: sessionID, directory, ...(focus ? { focus } : {}) });
      if (!features?.length) {
        featuresBox.appendChild(emptyLine('Şu an öneri yok.'));
        return;
      }
      for (const idea of features) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '8px';
        row.style.flexWrap = 'nowrap';
        const label = el('span', `${idea.title} — ${idea.why}`);
        label.style.flex = '1';
        label.style.minWidth = '0';
        label.style.overflowWrap = 'anywhere';
        row.appendChild(label);
        const saveButton = iconBtn('★', 'Kaydet');
        saveButton.onclick = () => act(async () => { await rpc().featureLaterSave({ directory, title: idea.title, why: idea.why }); row.textContent = ''; await renderLater(); });
        row.appendChild(saveButton);
        const planButton = iconBtn('✎', 'Planla');
        planButton.onclick = () => act(async () => { await startIdea(idea, true); row.textContent = ''; });
        row.appendChild(planButton);
        const buildButton = iconBtn('▶', 'Yap');
        buildButton.onclick = () => act(async () => { await startIdea(idea, false); row.textContent = ''; });
        row.appendChild(buildButton);
        const skipButton = iconBtn('✕', 'Geç');
        skipButton.onclick = () => { row.textContent = ''; };
        row.appendChild(skipButton);
        featuresBox.appendChild(row);
      }
    } catch (error) {
      showError(error);
    }
  };

  refreshButton.onclick = () => { void refresh(); };

  taskButton.onclick = () => {
    const title = String(taskInput.value ?? '').trim();
    if (!title) { taskInput.focus?.(); return; }
    act(async () => {
      await rpc().create({ title });
      taskInput.value = '';
    });
  };
  ideaButton.onclick = () => {
    const text = String(ideaInput.value ?? '').trim();
    if (!text) { ideaInput.focus?.(); return; }
    act(async () => {
      await rpc().ideaCapture({ text, source: 'other' });
      ideaInput.value = '';
    });
  };
  memoryButton.onclick = () => {
    const text = String(memoryInput.value ?? '').trim();
    if (!text) { memoryInput.focus?.(); return; }
    act(async () => {
      await rpc().memoryPut({ scope: 'global', text });
      memoryInput.value = '';
    });
  };

  wireEnter(taskInput, taskButton);
  wireEnter(ideaInput, ideaButton);
  wireEnter(memoryInput, memoryButton);
  wireEnter(projectInput, projectButton);
  wireEnter(focusInput, featureSuggestButton);
  wireEnter(envInput, deployButton);
  wireEnter(refInput, deployButton);

  void refresh();
  return root;
}

function renderSettings(ctx) {
  const root = el('div');
  root.style.padding = '16px';
  root.style.height = '100%';
  root.style.overflowY = 'auto';
  root.style.boxSizing = 'border-box';
  const settingsHeading = sectionHeading('Görevlerim', '☰');
  settingsHeading.style.marginTop = '0';
  root.appendChild(settingsHeading);
  const body = el('div', 'Yükleniyor…');
  root.appendChild(body);
  const limits = el('div');
  limits.style.marginTop = '12px';
  limits.style.opacity = '0.8';
  limits.textContent = 'Sınırlar: mesajınızdaki özel bilgiler (e-posta, kart numarası vb.) gönderilmeden önce gizlenir; ekler gizlenmez ve yanıtlar henüz geri açılmıyor. Görevler bu bilgisayarda saklanır. Telefon uygulaması (Tether) yalnızca DeepSeek tarafındadır; bu panel deneyseldir.';
  root.appendChild(limits);
  const reportButton = btn('Sorun bildirimi hazırla');
  reportButton.style.marginTop = '12px';
  root.appendChild(reportButton);
  const reportBox = el('pre', '');
  reportBox.style.whiteSpace = 'pre-wrap';
  reportBox.style.marginTop = '12px';
  reportBox.style.padding = '10px';
  reportBox.style.border = '1px solid rgba(127,127,127,0.35)';
  reportBox.style.borderRadius = '8px';
  reportBox.style.maxHeight = '320px';
  reportBox.style.overflowY = 'auto';
  reportBox.style.boxSizing = 'border-box';
  root.appendChild(reportBox);
  reportButton.onclick = async () => {
    try {
      const { text } = await ctx.client.rpc(PDOS_RPC).issueReport({ type: 'bug', description: '' });
      reportBox.textContent = text;
      try { await navigator.clipboard?.writeText(text); } catch { /* clipboard is best-effort */ }
    } catch (error) {
      reportBox.textContent = `Kullanılamıyor: ${error?.message ?? error}`;
    }
  };
  Promise.resolve()
    .then(() => ctx.client.rpc(PDOS_RPC).status({}))
    .then((status) => {
      body.textContent = `Görevler: ${status.tasks} · Fikirler: ${status.ideas} · Bellekler: ${status.memories ?? 0} · Sürüm ${status.rev}`;
    })
    .catch((error) => {
      body.textContent = `Kullanılamıyor: ${error?.message ?? error}`;
    });
  return root;
}

exports.default = {
  i18n: { en: { 'panel.title': 'My tasks' }, tr: { 'panel.title': 'Görevlerim' } },

  // Window setup: runs in every desktop window. Everything is guarded so a host without the
  // GUI contribution APIs (or without this module) simply contributes nothing.
  setup(ctx) {
    if (typeof ctx?.add !== 'function') return;
    let gui;
    try {
      gui = require('@opencode/plugin/gui');
    } catch {
      return;
    }
    const title = () => {
      try {
        return ctx.t?.('panel.title') ?? 'Görevlerim';
      } catch {
        return 'Görevlerim';
      }
    };
    const openPanel = () => {
      const session = ctx.sessions?.current?.();
      if (session) ctx.layout?.open?.(`${ctx.id}:main`, session);
    };
    try {
      if (gui?.Panel) {
        const mainTab = { id: 'main', get title() { return title(); }, closable: 'compact', fallback: true };
        ctx.add(gui.Panel, {
          id: 'main',
          region: 'side',
          list: (input) => (input?.open?.includes('main') ? [mainTab] : []),
          render: (props) => renderPanel(ctx, props),
        });
      }
    } catch { /* panel is best-effort */ }
    try {
      if (gui?.MenuItem) {
        ctx.add(gui.MenuItem, () => {
          const session = ctx.sessions?.current?.();
          return {
            menu: 'session.panel',
            id: 'open',
            title: title(),
            icon: 'folder',
            opened: !!session && ctx.layout?.state?.(`${ctx.id}:main`, session) !== 'closed',
            run: openPanel,
          };
        });
      }
    } catch { /* menu entry is best-effort */ }
    try {
      if (gui?.MenuItem) {
        ctx.add(gui.MenuItem, () => ({
          menu: 'session.panel',
          id: 'assistant',
          title: 'Asistanım',
          icon: 'folder',
          run: () => { void openAssistantChat(ctx).catch(() => {}); },
        }));
      }
    } catch { /* assistant menu entry is best-effort */ }
    try {
      if (gui?.SettingsPage) {
        ctx.add(gui.SettingsPage, {
          id: 'pdos',
          icon: 'server',
          get title() { return 'Görevlerim'; },
          render: () => renderSettings(ctx),
        });
      }
    } catch { /* settings page is best-effort */ }
  },

  // Main-process setup: the panel talks to the server part directly, so main only logs.
  main(ctx) {
    try {
      ctx.log?.write?.('info', 'composer-plus.pdos GUI lists tasks via server RPC');
    } catch { /* logging is best-effort */ }
  },
};

exports.PDOS_RPC = PDOS_RPC;
