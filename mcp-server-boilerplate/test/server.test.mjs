import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

test("the installed Zod release includes the GHSA-mrhx-c7xc-m3w5 fix", () => {
  const { version } = createRequire(import.meta.url)("zod/package.json");
  const [major, minor, patch] = version.split(".").map(Number);
  assert.ok(
    major > 4 || (major === 4 && (minor > 6 || (minor === 6 && patch >= 6))),
    `Expected Zod >= 4.6.6, got ${version}`
  );
});

test("echo_upper validates each stdio request and recovers after errors", { timeout: 15000 }, async (t) => {
  const client = new Client({ name: "cookbook-test", version: "1.0.0" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL("../dist/server.js", import.meta.url))],
    // Forward only the coverage directory to the server process during CI.
    env: process.env.NODE_V8_COVERAGE ? { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE } : {},
  });
  t.after(() => client.close());
  await client.connect(transport);

  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["echo_upper"]);
  assert.deepEqual(tools[0].inputSchema.required, ["text"]);
  assert.equal(tools[0].inputSchema.properties.text.type, "string");

  const echo = (args) => client.callTool({ name: "echo_upper", arguments: args });
  for (const args of [undefined, {}, { text: "" }, { text: null }, { text: 5 }, { text: [] }]) {
    const error = await echo(args);
    assert.equal(error.isError, true);
    assert.equal(error.content[0].type, "text");
    assert.match(error.content[0].text, /^Invalid arguments: /);
    if (args?.text === "") assert.match(error.content[0].text, /text must not be empty/);
  }
  await assert.rejects(client.callTool({ name: "missing" }), /Unknown tool: missing/);

  const strings = ["a", "¡mañana! 🚀 'ß'", "x".repeat(10000)];
  await Promise.all(strings.map(async (text) => {
    const result = await echo({ text });
    assert.ok(!result.isError);
    assert.deepEqual(result.content, [{ type: "text", text: text.toUpperCase() }]);
  }));
});
