# How Theseus works

This explains how the prototype is put together and why. It's a prototype: the aim was to get something people can click around and give feedback on, not a final design. The [last section](#prototype-shortcuts-to-revisit) lists the shortcuts worth revisiting in a rebuild.

## The big picture

```
data/*.yaml  ──►  src/data/db.ts  ──►  src/graph.ts + src/layouts.ts  ──►  React pages
(hand-edited)     load, validate,      turn data into boxes/lines         (React Flow graphs,
                  index, query          and position them                  Mermaid diagrams)
```

- **No backend.** Everything in `data/` is bundled into the site at build time. `npm run build` produces plain static files (`dist/`) that any web server can host: nginx on Kubernetes (see `Dockerfile`), GitHub/GitLab Pages, a file share.
- **Docs as data.** The facts live in small YAML files in git, one per thing. Changes are reviewed like code, history comes free, and the site is just a view over the files.
- **Theseus links out, it doesn't duplicate.** Each entry has a short summary and then links to the real docs, repos and people. It answers "what is this, what does it talk to, who do I ask?" and nothing deeper.

## The data model

All in `data/`. Types are in `src/data/types.ts`.

| Thing | Where | What it holds |
|---|---|---|
| **Area** (domain) | `domains/*.yaml` | Top-level grouping (Data Acquisition, Controls, …). Can have extra `diagrams`. |
| **System** | `systems/*.yaml` | The main entity. Summary, owners, contacts, links, `connects_to`, `scope`, `audiences`, `stack`, etc. |
| **Team** | `teams/*.yaml` | Name, contacts, links. Systems point at teams with `owners`. |
| **Beamline** | `beamlines/*.yaml` | Technique, group, PV prefix, systems it `uses`. |
| **Audience** | `audiences.yaml` | Kinds of people (visiting users, beamline scientists…) shown as 👤 boxes. |
| **Capability** | `capabilities.yaml` | What GDA does today; systems say which they take over with `provides`. |
| **Glossary** | `glossary.yaml` | Plain-English jargon (PV, IOC, plan…). |
| **Site settings** | `site.yaml` | Title, about text, feedback and repo links. |
| **Logos / diagrams** | `logos/`, `diagrams/` | Image files, Mermaid `.mmd` files. |

Key ideas in the system model:

- **Connections are declared once**, on one side (`connects_to`). "Used by" is worked out in reverse, so nothing has to be kept in sync.
- **Arrows show what flows into what.** By default, A listing `connects_to: B` draws B → A (B feeds A, e.g. a library into the app using it). `direction: out` flips it (A writes to B) and `direction: both` draws both heads (commands one way, status back).
- **Scope** says where a system is used: one beamline, a group of beamlines, or the whole facility (with a note like "rolling out"). A beamline's software list = what it lists in `uses` + every system whose scope covers it.
- **Tier and `part_of`.** `tier: detail` marks supporting systems and `part_of` marks apps inside a monorepo. Both are hidden in the Simple view.
- **Stack** (how it's built) is a tree of groups → tools → sub-tools, each with a one-line `what` for newcomers and an optional `note` only when the reason for a choice is unusual. `runs:` / `includes:` link tools across branches (e.g. CI runs the linter).
- **Placeholder** marks entries that are guesses nobody has checked. They show a warning badge.

### Validation

`db.ts` checks every reference when the data loads: unknown ids, missing files, bad directions, `runs:` names that don't exist, YAML syntax errors. Problems don't break the site; they're listed on the ⚠ **Data issues** page (top bar). In a real version this should also run in CI so broken data can't be merged.

## Code layout

| File | Job |
|---|---|
| `src/data/db.ts` | Loads all YAML with Vite's `import.meta.glob`, validates it, assigns team colours, and exposes query helpers (`usedBy`, `softwareOn`, `partsOf`, `stackUsers`, …). Everything else reads data only through `db`. |
| `src/graph.ts` | Turns data into React Flow nodes and edges: `overviewGraph` (areas), `systemsGraph` (systems around a focus, with neighbours, people, simple/detailed filtering), `stackGraph` (the "how it's built" tree). |
| `src/layouts.ts` | Pure layout maths with no imports, so it can be tested with plain Node: the **cluster** mind-map layout, the **tree** layout, and **curve routing** for cross-links. |
| `src/components/Graph.tsx` | The React Flow wrapper: node and edge components, hover highlighting, the Simple/Detailed toggle. |
| `src/components/Diagram.tsx` | Mermaid diagrams, including generating the GDA → new systems map. |
| `src/pages/*` | One component per page type: overview, area, system, team, beamlines, glossary, about. |
| `src/router.ts` | Tiny hash router (`#/system/blueapi`). |
| `src/detail.ts` | View preferences (Simple/Detailed, Mind map/Tree), shared between graphs and remembered in `localStorage`. |

**Routing.** Hash URLs (`#/system/blueapi`) mean every view has a shareable link and the static build works on any host without server rewrite rules.

## How the graphs are drawn

There are **two drawing engines**, on purpose for the prototype:

### React Flow, for the interactive graphs

Used for the overview, area, system, team and beamline graphs, and the "how it's built" tree. It supports clicking boxes to navigate, hovering to highlight a box's lines and fade the rest, dragging, zooming, and custom box designs.

React Flow doesn't position anything itself, so positions come from:

- **[dagre](https://github.com/dagrejs/dagre)** for the system graphs: a left-to-right layered layout. Theseus uses dagre's **edge routes** (`points`) rather than drawing straight from box to box. Dagre routes lines around boxes and reserves space for labels, which stops lines and labels overlapping boxes. If someone drags a box, that line falls back to a plain curve.
- **`layouts.ts`** for the stack tree:
  - **Mind map (cluster layout):** each group becomes its own cluster (group box in the middle, tools fanned around it facing away from the centre). The clusters are then pushed outwards until there's clear space between them.
  - **Tree:** one row per tool, columns by depth, extra space between groups.
  - **Cross-links** (`runs:` / `includes:`) are curved: `routeCurve` tries a straight line, then bends further either way until the curve misses every box.

### Mermaid, for the extra diagrams

Used for the diagram tabs on an area: **GDA → new systems** (generated from `capabilities.yaml` + each system's `provides:`) and **How a scan flows** (hand-written in `data/diagrams/scan-flow.mmd`). Mermaid was chosen because anyone can write a diagram as text in git without touching code. These tabs show an orange **"Prototype note: drawn with Mermaid"** label as a reminder.

Downsides: it lays itself out (little control), doesn't match the other graphs' look or hover behaviour, and is a large library (~660 KB, only loaded when a diagram tab is opened).

## Prototype shortcuts to revisit

- **Mermaid vs React Flow.** Decide on one engine for generated diagrams (probably React Flow, so it matches the rest), and keep Mermaid only for hand-written ones. Remove the "Prototype note" (in `Diagram.tsx`).
- **Placeholder data.** Most entries are guesses from public information. Only the Atlas section has started to be filled in properly.
- **Data issues aren't enforced.** Validation only shows on a page; it should run in CI.
- **Review reminders.** `last_reviewed` and `review_every_months` show badges, but nothing prompts owners yet (e.g. a scheduled job opening GitLab issues).
- **Everything is manual.** Public facts (descriptions, dependencies for "how it's built", owners from `CODEOWNERS`) could be pulled from GitHub/GitLab automatically, leaving people to fill in only what's in their heads.
- **Layouts are computed once.** Routes around boxes are worked out at load time. Dragging boxes doesn't re-route lines.
- **Contacts on systems vs teams.** Keeping contacts on teams is easier to maintain. Atlas currently has a system-level contact.
- **Single bundle of all data.** Fine for hundreds of entries. Thousands would want splitting or a small API.
