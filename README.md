# Theseus

A map of how Diamond's software systems fit together: the areas, the systems in them, how they connect, who owns them, and links out to their real docs.

**Prototype.** Most entries are placeholders and need checking by the people who own them.

📐 **[How it works / architecture](docs/ARCHITECTURE.md)**: data model, code layout, how the graphs are drawn (React Flow vs Mermaid) and the prototype shortcuts to revisit.

## Run it

Needs Node## The data

Everything lives in `data/`, mostly one YAML file per thing:

| Folder / file | What |
|---|---|
| `data/domains/*.yaml` | Top-level areas (Data Acquisition, Controls, …) and their extra diagrams |
| `data/systems/*.yaml` | Systems: summary, owners, contacts, links, connections, scope, how it's built |
| `data/teams/*.yaml` | Teams and contacts |
| `data/beamlines/*.yaml` | Beamlines: technique, PV prefix, software used |
| `data/audiences.yaml` | Kinds of people who use systems directly (👤 boxes) |
| `data/capabilities.yaml` | GDA capabilities, used to generate the "GDA → new systems" diagram |
| `data/glossary.yaml` | Plain-English jargon |
| `data/diagrams/`, `data/logos/` | Mermaid (`.mmd`) diagrams and logo images |
| `data/site.yaml` | Title, about text, feedback and repo links |

Minimal system:

```yaml
id: my-service
name: My Service
domain: daq                # must match a file in data/domains
summary: One sentence on what it does.
owners: [daq-core]         # team ids
contacts:
  - name: Jane Smith
    email: jane.smith@diamond.ac.uk
    role: Lead developer
links:
  repo: https://...
  docs: https://...
connects_to:
  - id: blueapi            # another system's id
    how: starts scans
    direction: both        # in (default) | out | both
```

Optional: `description`, `kind`, `logo`, `public`, `tier: detail`, `part_of`, `audiences`, `scope`, `stack`, `instances`, `provides`, `last_reviewed`, `review_every_months`, `placeholder`, `diagrams`. See [`data/systems/atlas.yaml`](data/systems/atlas.yaml) for a full example, including a `stack:` tree, and [the architecture doc](docs/ARCHITECTURE.md#the-data-model) for what each field means.

Broken references (unknown ids, missing files, bad YAML) show up on the ⚠ "Data issues" page.

ast_reviewed` (YYYY-MM-DD), `review_every_months`, `placeholder`, `diagrams`.

Broken references (unknown ids, missing files, bad YAML) show up on the ⚠ "Data issues" page.

## Deploying

`npm run build` produces a static site in `dist/`. The `Dockerfile` builds it into an nginx image, which can go on Kubernetes behind an ingress.
