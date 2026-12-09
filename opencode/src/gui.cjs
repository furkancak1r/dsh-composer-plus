// GUI part of Composer Plus / PDOS for OpenCode Desktop: a side panel with the PDOS tasks
// (create, detail, transitions, verification) and the idea inbox, plus the + menu entry that
// opens it. Prebuilt CommonJS by design: the host evaluates this one file in every window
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
  },
  required: ['taskId', 'title', 'status', 'reason', 'since'],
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
        },
        required: ['rev', 'attention', 'ready'],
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

function clear(node) {
  if (typeof node.replaceChildren === 'function') node.replaceChildren();
  else node.textContent = '';
}

function renderPanel(ctx, props) {
  const rpc = () => ctx.client.rpc(PDOS_RPC);
  const root = el('div');
  root.style.padding = '12px';

  const heading = el('div', 'PDOS tasks');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);

  const errorLine = el('div', '');
  errorLine.style.color = 'red';
  root.appendChild(errorLine);

  const todayHeading = el('div', 'Today');
  todayHeading.style.fontWeight = '600';
  todayHeading.style.marginTop = '12px';
  root.appendChild(todayHeading);
  const todayBox = el('div');
  root.appendChild(todayBox);

  const newTaskRow = el('div');
  const taskInput = el('input');
  taskInput.placeholder = 'New task title';
  newTaskRow.appendChild(taskInput);
  const taskButton = el('button', 'Add task');
  newTaskRow.appendChild(taskButton);
  root.appendChild(newTaskRow);

  const tasksBox = el('div');
  root.appendChild(tasksBox);

  const ideasHeading = el('div', 'Ideas');
  ideasHeading.style.fontWeight = '600';
  ideasHeading.style.marginTop = '16px';
  root.appendChild(ideasHeading);

  const newIdeaRow = el('div');
  const ideaInput = el('input');
  ideaInput.placeholder = 'New idea';
  newIdeaRow.appendChild(ideaInput);
  const ideaButton = el('button', 'Add idea');
  newIdeaRow.appendChild(ideaButton);
  root.appendChild(newIdeaRow);

  const ideasBox = el('div');
  root.appendChild(ideasBox);

  const memoryHeading = el('div', 'Memory');
  memoryHeading.style.fontWeight = '600';
  memoryHeading.style.marginTop = '16px';
  root.appendChild(memoryHeading);

  const newMemoryRow = el('div');
  const memoryInput = el('input');
  memoryInput.placeholder = 'New memory (global)';
  newMemoryRow.appendChild(memoryInput);
  const memoryButton = el('button', 'Add memory');
  newMemoryRow.appendChild(memoryButton);
  root.appendChild(newMemoryRow);

  const memoriesBox = el('div');
  root.appendChild(memoriesBox);

  const suggestButton = el('button', 'Suggest from this chat');
  suggestButton.style.marginTop = '8px';
  root.appendChild(suggestButton);
  const suggestionsBox = el('div');
  root.appendChild(suggestionsBox);
  suggestButton.onclick = async () => {
    const sessionID = props?.session?.id;
    if (!sessionID) {
      showError(new Error('open a session first'));
      return;
    }
    try {
      showError(null);
      const { suggestions } = await rpc().memorySuggest({ sessionId: sessionID });
      clear(suggestionsBox);
      if (!suggestions?.length) {
        suggestionsBox.appendChild(el('div', 'No memory suggestions.'));
        return;
      }
      for (const suggestion of suggestions) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.appendChild(el('span', `${suggestion.text} — ${suggestion.why}`));
        const accept = el('button', 'Accept');
        accept.onclick = () => act(async () => {
          await rpc().memoryPut({ scope: suggestion.global ? 'global' : 'project', text: suggestion.text });
          row.textContent = '';
        });
        row.appendChild(accept);
        const reject = el('button', 'Reject');
        reject.onclick = () => { row.textContent = ''; };
        row.appendChild(reject);
        suggestionsBox.appendChild(row);
      }
    } catch (error) {
      showError(error);
    }
  };

  const planHeading = el('div', 'Planned steps');
  planHeading.style.fontWeight = '600';
  planHeading.style.marginTop = '16px';
  root.appendChild(planHeading);
  const planBox = el('div');
  root.appendChild(planBox);

  const projectsHeading = el('div', 'Projects');
  projectsHeading.style.fontWeight = '600';
  projectsHeading.style.marginTop = '16px';
  root.appendChild(projectsHeading);
  const projectRow = el('div');
  const projectInput = el('input');
  projectInput.placeholder = 'New project name';
  projectRow.appendChild(projectInput);
  const projectButton = el('button', 'Add project');
  projectRow.appendChild(projectButton);
  root.appendChild(projectRow);
  const projectsBox = el('div');
  root.appendChild(projectsBox);

  const changesHeading = el('div', 'Changes');
  changesHeading.style.fontWeight = '600';
  changesHeading.style.marginTop = '16px';
  root.appendChild(changesHeading);
  const changesBox = el('div');
  root.appendChild(changesBox);

  const deploymentsHeading = el('div', 'Deployments');
  deploymentsHeading.style.fontWeight = '600';
  deploymentsHeading.style.marginTop = '16px';
  root.appendChild(deploymentsHeading);
  const deployRow = el('div');
  const envInput = el('input');
  envInput.placeholder = 'Environment';
  deployRow.appendChild(envInput);
  const refInput = el('input');
  refInput.placeholder = 'Ref (optional)';
  deployRow.appendChild(refInput);
  const deployButton = el('button', 'Record deployment');
  deployRow.appendChild(deployButton);
  root.appendChild(deployRow);
  const deploymentsBox = el('div');
  root.appendChild(deploymentsBox);

  const featureHeading = el('div', 'Feature ideas');
  featureHeading.style.fontWeight = '600';
  featureHeading.style.marginTop = '16px';
  root.appendChild(featureHeading);
  const featureRow = el('div');
  const focusInput = el('input');
  focusInput.placeholder = 'Focus topic (optional)';
  featureRow.appendChild(focusInput);
  const featureSuggestButton = el('button', 'Suggest features');
  featureRow.appendChild(featureSuggestButton);
  root.appendChild(featureRow);
  const featuresBox = el('div');
  root.appendChild(featuresBox);
  const laterHeading = el('div', 'Later');
  laterHeading.style.fontWeight = '600';
  laterHeading.style.marginTop = '12px';
  root.appendChild(laterHeading);
  const laterBox = el('div');
  root.appendChild(laterBox);

  const note = el('div', 'RUNNING acquires a fresh lease from the server part (generation-fenced).');
  note.style.marginTop = '12px';
  note.style.opacity = '0.7';
  root.appendChild(note);

  const showError = (error) => {
    errorLine.textContent = error ? `Unavailable: ${error?.message ?? error}` : '';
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
    const lines = [...attention, ...ready].slice(0, 8);
    if (lines.length === 0) {
      todayBox.appendChild(el('div', 'Nothing needs attention.'));
      return;
    }
    for (const item of lines) todayBox.appendChild(el('div', `${item.title} — ${item.status}`));
  }

  function renderTasks(tasks) {
    clear(tasksBox);
    if (tasks.length === 0) {
      tasksBox.appendChild(el('div', 'No tasks yet.'));
      return;
    }
    for (const task of tasks) {
      const row = el('div');
      row.style.marginTop = '10px';
      const titleButton = el('button', task.title);
      titleButton.style.fontWeight = '600';
      row.appendChild(titleButton);
      row.appendChild(el('span', ` — ${task.status}`));
      const detail = el('div', '');
      titleButton.onclick = async () => {
        if (detail.textContent) {
          detail.textContent = '';
          return;
        }
        try {
          showError(null);
          const { task: full } = await rpc().get({ taskId: task.id });
          const lines = [
            full.description || '(no description)',
            `Priority ${full.priority} · Verification ${full.verificationResult ?? 'none'}`,
            full.acceptance?.length ? `Acceptance: ${full.acceptance.join('; ')}` : 'Acceptance: none',
            full.sessions?.length ? `Sessions: ${full.sessions.join(', ')}` : 'Sessions: none',
            full.id,
          ];
          detail.textContent = lines.join('\n');
          detail.style.whiteSpace = 'pre-line';
        } catch (error) {
          showError(error);
        }
      };
      row.appendChild(detail);
      const actions = [...(ACTIONS[task.status] ?? [])];
      if (task.status === 'VERIFYING' && task.verificationResult === 'PASS') actions.push('COMPLETED');
      for (const to of actions) {
        const button = el('button', to);
        button.onclick = () => act(() => rpc().transition({ taskId: task.id, to }));
        row.appendChild(button);
      }
      if (VERIFIABLE.includes(task.status)) {
        const verifyButton = el('button', 'Verify PASS');
        verifyButton.onclick = () => act(() => rpc().verify({
          taskId: task.id,
          result: 'PASS',
          checks: [{ name: 'panel check', result: 'PASS' }],
        }));
        row.appendChild(verifyButton);
      }
      tasksBox.appendChild(row);
    }
  }

  function renderIdeas(ideas) {
    clear(ideasBox);
    if (ideas.length === 0) {
      ideasBox.appendChild(el('div', 'No ideas yet.'));
      return;
    }
    for (const idea of ideas) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.appendChild(el('span', `${idea.text} — ${idea.triage}`));
      if (idea.triage === 'NEW') {
        for (const triage of ['ACCEPTED', 'DEFERRED', 'ARCHIVED']) {
          const button = el('button', triage);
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
      planBox.appendChild(el('div', 'Open a session to see its planned steps.'));
      return;
    }
    try {
      const { steps } = await rpc().planGet({ sessionId: sessionID });
      if (!steps?.length) {
        planBox.appendChild(el('div', 'No planned steps for this session.'));
        return;
      }
      for (const step of steps) {
        planBox.appendChild(el('div', `- [ ] ${step.id} (after ${step.after}, when ${step.when}): ${step.tool} ${JSON.stringify(step.arguments)}`));
      }
    } catch (error) {
      showError(error);
    }
  }

  function renderChanges(report) {
    clear(changesBox);
    if (!report?.available) {
      changesBox.appendChild(el('div', `Git: ${report?.reason ?? 'unavailable'}`));
      return;
    }
    const aheadBehind = [report.ahead ? `ahead ${report.ahead}` : '', report.behind ? `behind ${report.behind}` : ''].filter(Boolean).join(', ');
    changesBox.appendChild(el('div', `${report.branch ?? '(detached)'} · ${report.changedFiles} changed file(s)${aheadBehind ? ` · ${aheadBehind}` : ''}`));
    for (const file of report.files ?? []) changesBox.appendChild(el('div', file));
    if (report.lastCommit) changesBox.appendChild(el('div', report.lastCommit));
  }

  function renderDeployments(deployments, projects) {
    clear(deploymentsBox);
    const project = projectForSession(projects);
    if (!project) {
      deploymentsBox.appendChild(el('div', 'No project matches this directory.'));
      return;
    }
    const own = deployments.filter((entry) => entry.projectId === project.id);
    if (!own.length) {
      deploymentsBox.appendChild(el('div', 'No deployments recorded.'));
      return;
    }
    for (const entry of own) {
      deploymentsBox.appendChild(el('div', `${entry.environment} · ${entry.status}${entry.ref ? ` · ${entry.ref}` : ''}`));
    }
  }

  deployButton.onclick = () => {
    const environment = String(envInput.value ?? '').trim();
    if (!environment) return;
    act(async () => {
      const { projects } = await rpc().projectsList({});
      const project = projectForSession(projects ?? []);
      if (!project) throw new Error('no project matches this directory - add one above');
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
      projectsBox.appendChild(el('div', 'No projects yet.'));
      return;
    }
    for (const project of projects) {
      projectsBox.appendChild(el('div', `${project.name} — ${project.status} · autonomy ${project.autonomy}`));
    }
  }

  projectButton.onclick = () => {
    const name = String(projectInput.value ?? '').trim();
    if (!name) return;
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
      memoriesBox.appendChild(el('div', 'No memories yet.'));
      return;
    }
    for (const memory of memories) {
      const row = el('div');
      row.style.marginTop = '8px';
      row.appendChild(el('span', `${memory.text} — ${memory.scope}`));
      const button = el('button', 'Delete');
      button.onclick = () => act(() => rpc().memoryRemove({ memoryId: memory.id }));
      row.appendChild(button);
      memoriesBox.appendChild(row);
    }
  }

  const startIdea = async (idea, plan) => {
    const created = await ctx.client.session.create({ title: plan ? `Plan: ${idea.title}` : idea.title });
    const sessionID = created?.id ?? created?.sessionID;
    if (!sessionID) throw new Error('the new session could not be created');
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
      laterBox.appendChild(el('div', 'Open a session to see its later ideas.'));
      return;
    }
    try {
      const { ideas } = await rpc().featureLaterGet({ directory });
      if (!ideas?.length) {
        laterBox.appendChild(el('div', 'No saved ideas.'));
        return;
      }
      for (const idea of ideas) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.appendChild(el('span', `${idea.title} — ${idea.why}`));
        const planButton = el('button', 'Plan');
        planButton.onclick = () => act(async () => { await startIdea(idea, true); await rpc().featureLaterRemove({ directory, title: idea.title }); await renderLater(); });
        row.appendChild(planButton);
        const buildButton = el('button', 'Build');
        buildButton.onclick = () => act(async () => { await startIdea(idea, false); await rpc().featureLaterRemove({ directory, title: idea.title }); await renderLater(); });
        row.appendChild(buildButton);
        const removeButton = el('button', 'Remove');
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
      showError(new Error('open a session first'));
      return;
    }
    try {
      showError(null);
      clear(featuresBox);
      const focus = String(focusInput.value ?? '').trim();
      const { features } = await rpc().featureIdeas({ sessionId: sessionID, directory, ...(focus ? { focus } : {}) });
      if (!features?.length) {
        featuresBox.appendChild(el('div', 'No feature suggestions right now.'));
        return;
      }
      for (const idea of features) {
        const row = el('div');
        row.style.marginTop = '8px';
        row.appendChild(el('span', `${idea.title} — ${idea.why}`));
        const saveButton = el('button', 'Save');
        saveButton.onclick = () => act(async () => { await rpc().featureLaterSave({ directory, title: idea.title, why: idea.why }); row.textContent = ''; await renderLater(); });
        row.appendChild(saveButton);
        const planButton = el('button', 'Plan');
        planButton.onclick = () => act(async () => { await startIdea(idea, true); row.textContent = ''; });
        row.appendChild(planButton);
        const buildButton = el('button', 'Build');
        buildButton.onclick = () => act(async () => { await startIdea(idea, false); row.textContent = ''; });
        row.appendChild(buildButton);
        const skipButton = el('button', 'Skip');
        skipButton.onclick = () => { row.textContent = ''; };
        row.appendChild(skipButton);
        featuresBox.appendChild(row);
      }
    } catch (error) {
      showError(error);
    }
  };

  taskButton.onclick = () => {
    const title = String(taskInput.value ?? '').trim();
    if (!title) return;
    act(async () => {
      await rpc().create({ title });
      taskInput.value = '';
    });
  };
  ideaButton.onclick = () => {
    const text = String(ideaInput.value ?? '').trim();
    if (!text) return;
    act(async () => {
      await rpc().ideaCapture({ text, source: 'other' });
      ideaInput.value = '';
    });
  };
  memoryButton.onclick = () => {
    const text = String(memoryInput.value ?? '').trim();
    if (!text) return;
    act(async () => {
      await rpc().memoryPut({ scope: 'global', text });
      memoryInput.value = '';
    });
  };

  void refresh();
  return root;
}

// Damon-like assistant: a logical assistant over native sessions. The panel sends the user's
// text to a dedicated assistant session (created lazily, reused afterwards); that session has
// the same PDOS tools and receives the pdos-memory packet through the prompt hook, like any
// other session in this location. Replies land in the assistant session itself - the panel is
// the composer, not a second chat runtime. ponytail: one reused assistant session per window
// module copy; a named/described Damon session registry is future work.
let assistantSessionID = null;

function renderAssistant(ctx) {
  const root = el('div');
  root.style.padding = '12px';
  const heading = el('div', 'Assistant (Damon)');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);
  const intro = el('div', 'Ask about your tasks, ideas and memory. The assistant runs in its own native session with the PDOS tools; open that session to read its replies.');
  intro.style.opacity = '0.8';
  root.appendChild(intro);
  const errorLine = el('div', '');
  errorLine.style.color = 'red';
  root.appendChild(errorLine);
  const row = el('div');
  const input = el('input');
  input.placeholder = 'Ask the assistant…';
  row.appendChild(input);
  const button = el('button', 'Send');
  row.appendChild(button);
  root.appendChild(row);
  const status = el('div', '');
  root.appendChild(status);
  button.onclick = async () => {
    const text = String(input.value ?? '').trim();
    if (!text) return;
    try {
      errorLine.textContent = '';
      if (!assistantSessionID) {
        const created = await ctx.client.session.create({ title: 'PDOS Assistant (Damon)' });
        assistantSessionID = created?.id ?? created?.sessionID ?? null;
        if (assistantSessionID) {
          try { await ctx.client.rpc(PDOS_RPC).assistantRegister({ sessionId: assistantSessionID }); } catch { /* registration is best-effort */ }
        }
      }
      if (!assistantSessionID) throw new Error('the assistant session could not be created');
      await ctx.client.session.prompt({ sessionID: assistantSessionID, text });
      input.value = '';
      status.textContent = 'Sent to the assistant session.';
    } catch (error) {
      errorLine.textContent = `Unavailable: ${error?.message ?? error}`;
    }
  };
  return root;
}

function renderSettings(ctx) {
  const root = el('div');
  root.style.padding = '16px';
  const heading = el('div', 'Composer Plus PDOS');
  heading.style.fontWeight = '600';
  heading.style.marginBottom = '8px';
  root.appendChild(heading);
  const body = el('div', 'Loading…');
  root.appendChild(body);
  const limits = el('div');
  limits.style.marginTop = '12px';
  limits.style.opacity = '0.8';
  limits.textContent = 'Limits: prompt text is masked for privacy (attachments are not, replies are not unmasked yet); execution records are not written yet (leases fence transitions in the meantime); tasks are stored locally per machine; Tether (iPhone) stays DeepSeek-only; this GUI is experimental.';
  root.appendChild(limits);
  const reportButton = el('button', 'Prepare issue report');
  reportButton.style.marginTop = '12px';
  root.appendChild(reportButton);
  const reportBox = el('pre', '');
  reportBox.style.whiteSpace = 'pre-wrap';
  root.appendChild(reportBox);
  reportButton.onclick = async () => {
    try {
      const { text } = await ctx.client.rpc(PDOS_RPC).issueReport({ type: 'bug', description: '' });
      reportBox.textContent = text;
      try { await navigator.clipboard?.writeText(text); } catch { /* clipboard is best-effort */ }
    } catch (error) {
      reportBox.textContent = `Unavailable: ${error?.message ?? error}`;
    }
  };
  Promise.resolve()
    .then(() => ctx.client.rpc(PDOS_RPC).status({}))
    .then((status) => {
      body.textContent = `Tasks: ${status.tasks} · Ideas: ${status.ideas} · Memories: ${status.memories ?? 0} · Revision ${status.rev} · ${status.platform} instance ${status.instanceId}`;
    })
    .catch((error) => {
      body.textContent = `Unavailable: ${error?.message ?? error}`;
    });
  return root;
}

exports.default = {
  i18n: { en: { 'panel.title': 'PDOS tasks' } },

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
        return ctx.t?.('panel.title') ?? 'PDOS tasks';
      } catch {
        return 'PDOS tasks';
      }
    };
    const openPanel = () => {
      const session = ctx.sessions?.current?.();
      if (session) ctx.layout?.open?.(`${ctx.id}:main`, session);
    };
    const openAssistant = () => {
      const session = ctx.sessions?.current?.();
      if (session) ctx.layout?.open?.(`${ctx.id}:assistant`, session);
    };
    try {
      if (gui?.Panel) {
        const mainTab = { id: 'main', get title() { return title(); }, closable: 'compact', fallback: true };
        const assistantTab = { id: 'assistant', get title() { return 'Assistant'; }, closable: 'compact' };
        ctx.add(gui.Panel, {
          id: 'main',
          region: 'side',
          list: (input) => {
            const tabs = [];
            if (input?.open?.includes('main')) tabs.push(mainTab);
            if (input?.open?.includes('assistant')) tabs.push(assistantTab);
            return tabs;
          },
          render: (props) => (props?.tab?.id === 'assistant' ? renderAssistant(ctx) : renderPanel(ctx, props)),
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
        ctx.add(gui.MenuItem, () => {
          const session = ctx.sessions?.current?.();
          return {
            menu: 'session.panel',
            id: 'assistant',
            title: 'PDOS Assistant',
            icon: 'folder',
            opened: !!session && ctx.layout?.state?.(`${ctx.id}:assistant`, session) !== 'closed',
            run: openAssistant,
          };
        });
      }
    } catch { /* assistant menu entry is best-effort */ }
    try {
      if (gui?.SettingsPage) {
        ctx.add(gui.SettingsPage, {
          id: 'pdos',
          icon: 'server',
          get title() { return 'PDOS'; },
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
