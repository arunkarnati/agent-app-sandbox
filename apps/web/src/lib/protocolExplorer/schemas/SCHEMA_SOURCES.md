# Protocol schema sources

These checked-in JSON files are formatter-normalized snapshots used by the
Protocol Explorer. Update the source URL and snapshot together when refreshing
them.

| File                                | Source revision                                                                                                                                       | License                                    |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `ag-ui-v1.0.json`                   | [AG-UI `fdbca490`](https://github.com/ag-ui-protocol/ag-ui/blob/fdbca490dc90fd8fbce2b342df79383bd70559af/docs/spec/1.0/schema.json)                   | [MIT](licenses/AG-UI-MIT.txt)              |
| `a2ui-agent-to-renderer-v1.0.json`  | [A2UI `24d1bf9c`](https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/agent_to_renderer.json)  | [Apache 2.0](licenses/A2UI-Apache-2.0.txt) |
| `a2ui-common-types-v1.0.json`       | [A2UI `24d1bf9c`](https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/common_types.json)       | [Apache 2.0](licenses/A2UI-Apache-2.0.txt) |
| `a2ui-catalog-definition-v1.0.json` | [A2UI `24d1bf9c`](https://github.com/a2ui-project/a2ui/blob/24d1bf9c830071f74c9c908433e73cc6cbe0aa33/specification/v1_0/json/catalog_definition.json) | [Apache 2.0](licenses/A2UI-Apache-2.0.txt) |

The direct AG-UI backend runtime uses
[`basicCatalogV1Schema.json`](../../a2ui/basicCatalogV1Schema.json), a trimmed
schema snapshot from `@a2ui/web_core@0.15.0` at
`src/v1_0/schemas/catalogs/basic/catalog.json`. It carries only the catalog
protocol version, components, functions, and local definitions. The source is
licensed under [Apache 2.0](licenses/A2UI-Apache-2.0.txt).

SSE is represented as its line-oriented fields in the catalog and links to the
[WHATWG Server-sent events specification](https://html.spec.whatwg.org/multipage/server-sent-events.html).
