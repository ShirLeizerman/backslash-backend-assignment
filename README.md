# Graph Query Engine

A lightweight REST API that filters a service dependency graph on demand. The system loads a static topology once at startup, indexes it for efficient traversal, and applies composable graph queries through a pipeline of specifications driven by HTTP query parameters.

---

## Overview

The API exposes a single endpoint that returns a subgraph of the full topology. Clients narrow the result set by combining optional filters:

| Query parameter   | Effect |
|-------------------|--------|
| `publicExposed=true` | Keeps nodes reachable **downstream** from any publicly exposed entry point |
| `endInSink=true`     | Keeps nodes on paths that **upstream** lead into a data-store sink (`rds`, `sql`) |
| `vulnerable=true`    | Keeps vulnerable nodes and any nodes connected to them by an edge |

Filters are **additive and sequential**: each filter receives the output of the previous one, so `?publicExposed=true&endInSink=true` returns the intersection of both criteria applied in order.

---

## Quick Start

### Prerequisites

- Node.js 20+
- npm

### Install & Run

```bash
npm install
npm run dev
```

The server starts at `http://localhost:3000` (override with `PORT`).

### Example Requests

```bash
# Full graph
curl http://localhost:3000/api/graph

# Publicly exposed downstream subgraph
curl "http://localhost:3000/api/graph?publicExposed=true"

# Services upstream of database sinks
curl "http://localhost:3000/api/graph?endInSink=true"

# Vulnerable nodes and their immediate connections
curl "http://localhost:3000/api/graph?vulnerable=true"

# Combined filters (applied in sequence)
curl "http://localhost:3000/api/graph?publicExposed=true&endInSink=true&vulnerable=true"
```

---

## Architecture

The codebase follows a layered design that separates data access, query logic, and HTTP concerns.

```
┌─────────────────────────────────────────────────────────┐
│  app.ts              HTTP bootstrap, route registration   │
├─────────────────────────────────────────────────────────┤
│  GraphController     Maps query params → filter pipeline│
├─────────────────────────────────────────────────────────┤
│  QueryEngine         Composes and executes filters      │
│  GraphFilter (*)     Specification implementations      │
├─────────────────────────────────────────────────────────┤
│  GraphRepository     Load, normalize, index graph data  │
├─────────────────────────────────────────────────────────┤
│  data/graph.json       Static source topology           │
└─────────────────────────────────────────────────────────┘
```

| Layer | Responsibility |
|-------|----------------|
| **Domain** (`graph.types.ts`) | Core types and the `GraphFilter` contract |
| **Repository** (`graph.repository.ts`) | Persistence, normalization, and adjacency indexes |
| **Engine** (`query.engine.ts`, `filters/`) | Composable query specifications |
| **Controller** (`graph.controller.ts`) | Request parsing and response serialization |
| **App** (`app.ts`) | Process lifecycle and dependency wiring |

---

## Design Principles

### Specification Pattern

Each filter is a **specification**: a self-contained predicate over the graph that answers *"does this subgraph satisfy my criteria?"* by returning a new, smaller `Graph`.

```typescript
export interface GraphFilter {
  apply(graph: Graph): Graph;
}
```

Concrete specifications live in `src/engine/filters/`:

| Filter | Strategy |
|--------|----------|
| `PublicExposedFilter` | Forward BFS from nodes where `publicExposed === true` |
| `SinkFilter` | Reverse BFS from sink nodes (RDS / SQL data stores) |
| `VulnerabilityFilter` | Retain nodes flagged as vulnerable plus their edge-adjacent neighbors |

The `QueryEngine` does not know filter internals. It only holds a list of `GraphFilter` instances and folds them over the input graph:

```typescript
return this.filters.reduce((currentGraph, filter) => {
  return filter.apply(currentGraph);
}, initialGraph);
```

This keeps traversal algorithms, sink heuristics, and vulnerability rules isolated and testable in isolation.

### Open/Closed Principle (OCP)

The system is **open for extension, closed for modification**:

- **Closed:** `QueryEngine`, `GraphController`, and `GraphFilter` do not need to change when a new query type is introduced.
- **Open:** Add a new class implementing `GraphFilter`, register it in the controller behind a new query parameter, and the pipeline picks it up automatically.

For example, adding a `?hasLogging=true` filter would require only:

1. A new `LoggingFilter implements GraphFilter` in `src/engine/filters/`.
2. A conditional `engine.addFilter(...)` branch in the controller.

No changes to the engine's execution loop, the repository, or existing filters.

---

## Graph Optimization — O(V + E)

Naïvely scanning the raw `edges` array on every traversal would cost **O(E)** per neighbor lookup and degrade BFS to **O(V × E)**. Instead, the repository precomputes three indexes at startup in a single **O(V + E)** pass:

| Index | Structure | Purpose |
|-------|-----------|---------|
| `nodeMap` | `Map<string, Node>` | O(1) node lookup by ID |
| `adjacencyList` | `Map<string, string[]>` | Forward edges: source → targets |
| `reverseAdjacencyList` | `Map<string, string[]>` | Reverse edges: target → sources |

### Why a reverse adjacency list?

`PublicExposedFilter` walks **downstream** (following outgoing edges), so it uses `getNeighbors()` backed by the forward list.

`SinkFilter` walks **upstream** (from database sinks toward callers). Without a reverse index, each step would require scanning all edges to find predecessors — O(E) per hop. The reverse adjacency list reduces each predecessor lookup to **O(out-degree of the target)**, and the full reverse BFS runs in **O(V + E)**.

```
Forward BFS (public exposed):     node ──► neighbor     via adjacencyList
Reverse BFS (sink paths):         neighbor ◄── node     via reverseAdjacencyList
```

### Amortized cost

| Operation | Complexity |
|-----------|------------|
| Startup indexing | O(V + E) — once |
| Single BFS filter | O(V + E) |
| Node lookup | O(1) |
| k filters in pipeline | O(k × (V + E)) |

Because the graph is loaded once and indexed in memory, repeated API calls pay only the cost of the active filter pipeline — not repeated disk I/O or index reconstruction.

---

## Data Assumptions

The raw `data/graph.json` format differs from the internal domain model. The repository normalizes on load.

### Input format (source JSON)

```jsonc
{
  "nodes": [
    { "name": "auth-service", "kind": "service", "publicExposed": false, "vulnerabilities": [...] }
  ],
  "edges": [
    { "from": "auth-service", "to": ["verification-code-service", "prod-postgresdb"] }
  ]
}
```

### Normalization rules

| Raw field | Internal field | Rule |
|-----------|----------------|------|
| `name` | `id` and `name` | Node identity is the `name` string; assumed unique |
| `kind` / `type` | `type` | `kind` takes precedence; defaults to `""` |
| `vulnerabilities[]` | `hasVulnerability` | `true` when the array is non-empty |
| `from` / `to` | `source` / `target` | `to` may be a string or an array; each target becomes a separate edge |

### Semantic assumptions

1. **Directed graph** — edges represent one-way dependencies (A calls B). Reverse traversal is logical, not an edge reversal in the data.
2. **Static topology** — the graph is read from disk at process start and held in memory. There is no hot-reload or external data source.
3. **Sink detection** — a node is treated as a sink when `type` is `rds` or `sql` (case-insensitive), or when `name` contains `"rds"` or `"sql"`. This covers nodes like `prod-postgresdb` with `kind: "rds"`.
4. **Public exposure** — only nodes with `publicExposed: true` seed the downstream BFS. Missing or `false` values are treated as not public.
5. **Vulnerability** — a node is vulnerable if `hasVulnerability` is set during normalization, or if a legacy `vulnerable` flag is present. Connected non-vulnerable neighbors are retained to preserve attack-path context.
6. **Referential integrity** — edge endpoints are assumed to reference valid node names. Dangling references are not validated; they simply produce empty traversal results.
7. **Extensible node metadata** — additional JSON fields (`language`, `path`, `metadata`, etc.) are preserved on the node object for forward compatibility.

---

## Project Structure

```
backslash-home-assignment/
├── data/
│   └── graph.json                  # Source topology
├── src/
│   ├── app.ts                      # Application entry point
│   ├── controllers/
│   │   └── graph.controller.ts     # HTTP handler
│   ├── domain/
│   │   └── graph.types.ts          # Domain types & GraphFilter contract
│   ├── engine/
│   │   ├── query.engine.ts         # Filter pipeline executor
│   │   └── filters/
│   │       ├── public.filter.ts    # Downstream public-exposure spec
│   │       ├── sink.filter.ts      # Upstream sink-path spec
│   │       └── vulnerability.filter.ts
│   └── repository/
│       └── graph.repository.ts     # Load, normalize, index
├── package.json
├── tsconfig.json
└── README.md
```

---

## Testing

Unit tests use [Vitest](https://vitest.dev/) and cover the repository, query engine, and each graph filter in isolation.

```bash
npm test          # single run
npm run test:watch  # watch mode
```

| Suite | What it verifies |
|-------|------------------|
| `graph.repository.test.ts` | JSON normalization, adjacency indexes, empty-file error |
| `query.engine.test.ts` | Filter pipeline composition and sequential chaining |
| `public.filter.test.ts` | Downstream BFS from public entry points |
| `sink.filter.test.ts` | Upstream BFS toward RDS/SQL sinks |
| `vulnerability.filter.test.ts` | Vulnerable nodes and edge-adjacent neighbors |

Tests use a small fixture graph in `tests/fixtures/small-graph.json` so filter behavior is deterministic and independent of the full production dataset.

---

## Technology Stack

| Tool | Role |
|------|------|
| **TypeScript** | Type-safe domain modeling and compile-time checks |
| **Express 5** | HTTP server |
| **tsx** | ESM-native TypeScript execution in development |
| **Node.js ESM** | Native `import`/`export` with `"type": "module"` |

TypeScript is configured with `module: nodenext`, `verbatimModuleSyntax`, and strict mode. Relative imports use `.js` extensions as required by Node ESM resolution.

---

## Error Handling

| Condition | Behavior |
|-----------|----------|
| Empty or missing `graph.json` | Process fails at startup with an explicit error |
| Unhandled exception during query | HTTP 500 with `{ "error": "Internal Server Error" }` |
| No query parameters | Returns the full normalized graph |

---

## Future Extensions

The architecture supports several improvements without structural changes:

- **New specifications** — implement `GraphFilter` and wire a query parameter.
- **Filter ordering policy** — make pipeline order configurable or commutative where safe.
- **Persistence backends** — swap `GraphRepository` for a database or streaming source while keeping indexes behind the same interface.
- **Response projection** — add a view layer to trim node payloads without touching filter logic.

---

## License

ISC
