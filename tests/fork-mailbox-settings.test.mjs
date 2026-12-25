import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

// eagleconnect fork (see FORK.md): administrators manage the mailbox settings of other accounts on every license plan.
// The Email app lives in its own repository (packages/plugin-app-email, downloaded at build time), so its own test of the
// license requirement cannot be edited here: it is listed in tests/fork-expected-failures.txt and replaced by this one.

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const directory = mkdtempSync(join(root, "node_modules", "fork-mailbox-settings-test-"));
after(() => rmSync(directory, { recursive: true, force: true }));
await build({
	stdin: {
		contents: `
			export { SqliteDatabase } from "./server/runtime/sqlite-database.ts";
			export { applyMigrations } from "./server/runtime/migrate.ts";
			export { createSession } from "./src/lib/auth/session.ts";
			export * as detail from "./packages/plugin-app-email/src/routes/mailboxes/[id]/route.ts";
		`,
		resolveDir: root,
		sourcefile: "fork-mailbox-settings-test-entry.ts",
	},
	outfile: join(directory, "entry.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node24",
	tsconfig: join(root, "tsconfig.json"),
	packages: "external",
	alias: { "next/headers": "next/headers.js", "next/server": "next/server.js", "cloudflare:workers": "./server/runtime/cloudflare-workers.ts" },
	logLevel: "silent",
});
const { SqliteDatabase, applyMigrations, createSession, detail } = await import(pathToFileURL(join(directory, "entry.mjs")).href);

async function fixture(t, plan, state) {
	const database = new SqliteDatabase(":memory:");
	t.after(() => database.db.close());
	await applyMigrations(database, join(root, "drizzle/migrations"));
	const sql = database.db;
	const addUser = sql.prepare(`INSERT INTO users (id, email, password_hash, name, role, is_primary_admin, created_by_user_id, created_at)
		VALUES (?, ?, 'hash', ?, ?, ?, ?, 1)`);
	addUser.run("primary", "owner@one.test", "Owner", "admin", 1, null);
	addUser.run("sam", "sam@one.test", "Sam", "user", 0, "primary");
	addUser.run("remote", "remote@one.test", "Remote", "user", 0, "primary");
	sql.exec(`
		INSERT INTO domains (id, user_id, hostname, zone_id, status, created_at) VALUES ('one', 'primary', 'one.test', 'zone-one', 'active', 1);
		INSERT INTO mailboxes (id, user_id, domain_id, local_part, display_name, type, use_all_domains, disabled, created_at)
			VALUES ('m-sam', 'sam', 'one', 'sam', 'Sam', 'personal', 0, 0, 1);
	`);
	sql.prepare("INSERT INTO license_settings (id, instance_id, plan, state, features, updated_at) VALUES ('default', 'fork-test', ?, ?, '[]', 1)").run(plan, state);
	const env = { DB: database, MAILFLARE_RUNTIME: "node", CF_TOKEN: "test-only", BUCKET: { async put() {}, async get() { return null; } } };
	globalThis.__mailflareNodeEnv = env;
	t.after(() => { delete globalThis.__mailflareNodeEnv; });
	t.mock.method(globalThis, "fetch", async () => { throw new Error("no network in tests"); });
	const context = { params: Promise.resolve({ id: "m-sam" }) };
	return async (actor, method, body) => detail[method](new Request("https://mail.test/api/mailboxes/m-sam", {
		method,
		headers: { Authorization: `Bearer ${await createSession(env, actor)}`, Origin: "https://mail.test", "Content-Type": "application/json" },
		...(body ? { body: JSON.stringify(body) } : {}),
	}), context);
}

for (const [plan, state] of [["community", "inactive"], ["pro", "active"], ["team", "active"], ["business", "active"]]) {
	test(`administrative mailbox settings work on the ${plan} plan`, async (t) => {
		const call = await fixture(t, plan, state);
		assert.equal((await call("primary", "GET")).status, 200);
		assert.equal((await call("primary", "PATCH", { displayName: "Renamed" })).status, 200);
		assert.equal((await call("remote", "GET")).status, 404, "other users still have no access");
	});
}
