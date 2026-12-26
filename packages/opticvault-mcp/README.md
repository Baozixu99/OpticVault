# OpticVault MCP

Use 33 React simulations from an MCP client. This stdio server ships the complete TSX files, bilingual control definitions, presets and examples. Node.js 22 or newer is required. The installed CLI has no runtime dependencies and reads the bundled catalog offline by default.

## Connect with npm

Add this server to your MCP client. The first launch downloads the pinned package from npm. No repository checkout is required.

```json
{
  "mcpServers": {
    "opticvault": {
      "command": "npx",
      "args": ["--yes", "opticvault-mcp@1.1.0"]
    }
  }
}
```

## Connect with a release archive

Download a trusted `opticvault-mcp-1.1.0.tgz` or build it in the source checkout following the instructions below. Point the client at the archive using an absolute path. npm unpacks the local archive into its cache.

```json
{
  "mcpServers": {
    "opticvault": {
      "command": "npx",
      "args": ["--offline", "--yes", "--package=/absolute/path/to/opticvault-mcp-1.1.0.tgz", "opticvault-mcp"]
    }
  }
}
```

To install once and launch with Node directly, run this in a dedicated directory.

```sh
npm install --offline --ignore-scripts --no-audit --no-fund /absolute/path/to/opticvault-mcp-1.1.0.tgz
```

In the MCP client settings, replace the example path with the absolute path inside that directory. The process accepts one JSON-RPC message per line. Startup diagnostics go to stderr.

```json
{
  "mcpServers": {
    "opticvault": {
      "command": "node",
      "args": ["/absolute/path/to/node_modules/opticvault-mcp/bin/cli.mjs"]
    }
  }
}
```

To run the installed command from the same directory, use `npx --offline opticvault-mcp`. The CLI stays open while waiting for client requests.

## Tools

| Tool                 | Inputs                                   | Result                                                                          |
| -------------------- | ---------------------------------------- | ------------------------------------------------------------------------------- |
| `list_capsules`      | Optional `category`, `stack`, `keyword`  | Ordered bilingual summaries                                                     |
| `get_capsule_detail` | `id`                                     | Controls, parameter schema, presets, principles, dependencies and data examples |
| `get_capsule_source` | `id`                                     | Complete TSX, filename and JSX usage                                            |
| `get_embed_snippet`  | `id`, optional `theme`, `lang`, `params` | Configured iframe, URL and shadcn install command                               |

Try “Find the cross-domain IPC demo and give me its dark iframe with flood enabled.” Returned links and install commands require a reachable site hosting the same release.

## Catalog configuration

The default source is `data/catalog.json` beside the installed CLI. The server never auto-detects a registry from the caller's working directory. It reads source code as text and does not execute it.

- Set `OPTICVAULT_REGISTRY_URL` to a trusted absolute file path, `file:` URL or HTTP(S) URL. Use a full `catalog.json` to change versions. It carries source and metadata together.
- An OpticVault shadcn registry such as `/absolute/path/public/r/index.json` is supported as a mirror of the same release. IDs, order and TSX contents must match because its index omits control schemas.
- Explicit network sources load once per process. The server applies a four-second request timeout and one retry on connection errors, HTTP 429 or server errors. Invalid catalogs fail at startup.
- `PUBLIC_ORIGIN` overrides the gallery URL and install command base. Include the deployment path, e.g. `https://example.org/OpticVault/`.

## Build and test in the repository

The checkout requires Node.js 22.18 or newer. Run these commands from the repository root.

```sh
npm ci
npm run build:registry
npm run qa:mcp-package
```

The package test builds `.qa-reports/opticvault-mcp-1.1.0.tgz`, installs it offline into a temporary project, tests each tool and checks remote and local catalog handling. Building an archive does not publish it.
