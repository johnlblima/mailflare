import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

// eagleconnect fork (see FORK.md): accounts can be managed, with no seat limit, on every install, licensed or not.
// Branding, shared mailboxes and forwarding still follow the license exactly as upstream.

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = mkdtempSync(join(root, "tests", ".tmp-fork-accounts-"));
after(() => rmSync(outDir, { recursive: true, force: true }));
const mocks = {
	"drizzle-orm": "export const eq=()=>0,and=()=>0,count=()=>0;",
	"@/db/schema": "const c=new Proxy({}, {get:(_,k)=>String(k)});export const users=c,licenseSettings=c;",
	// One query builder for both callers: the license read ends in .limit(), the seat count is awaited after .where().
	"@/db": "export function getDb(){if(globalThis.__fork.dbFails)throw new Error('db down');const q={from(){return q},where(){return q},limit(){return Promise.resolve([globalThis.__fork.settings])},then(ok,ko){return Promise.resolve([{total:globalThis.__fork.enabled}]).then(ok,ko)}};return {select(){return q}}}",
	"./paymug": "export async function callPaymugLicenseApi(){throw new Error('no network in tests')}",
};
await build({
	stdin: {
		contents: 'export { getAccountSeatError } from "./src/lib/licenses/seats.ts"; export { getLicenseEntitlements } from "./src/lib/licenses/service.ts";',
		resolveDir: root,
		loader: "ts",
	},
	outfile: join(outDir, "seats.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	packages: "external",
	alias: { "@": join(root, "src") },
	plugins: [{
		name: "mock-deps",
		setup(builder) {
			const names = Object.keys(mocks).map((name) => name.replace(/[/.-]/g, "\\$&")).join("|");
			builder.onResolve({ filter: new RegExp(`^(${names})$`) }, (args) => ({ path: args.path, namespace: "mock" }));
			builder.onLoad({ filter: /.*/, namespace: "mock" }, (args) => ({ contents: mocks[args.path], loader: "js" }));
		},
	}],
	logLevel: "silent",
});
const { getAccountSeatError, getLicenseEntitlements } = await import(pathToFileURL(join(outDir, "seats.mjs")).href);

const settings = (plan, state, seatLimit) => ({
	id: "default", instanceId: "i1", instanceUrl: null, licenseKeyHash: null, plan, state, features: "[]", seatLimit,
	activatedAt: null, validatedAt: null, updatedAt: null,
});
const run = (fork) => { globalThis.__fork = { enabled: 1, dbFails: false, ...fork }; };

test("an unlicensed install manages accounts with no seat limit", async () => {
	run({ settings: settings("community", "inactive", 1), enabled: 25 });
	const entitlements = await getLicenseEntitlements({});
	assert.equal(entitlements.plan, "community");
	assert.equal(entitlements.canManageAccounts, true);
	assert.equal(entitlements.accountSeatLimit, null);
	assert.equal(await getAccountSeatError({}), null);
});

test("other entitlements still follow the license", async () => {
	run({ settings: settings("community", "inactive", 1) });
	let entitlements = await getLicenseEntitlements({});
	assert.deepEqual([entitlements.canCustomizeBranding, entitlements.canShareMailboxes, entitlements.canForwardEmail], [false, false, false]);

	run({ settings: settings("team", "active", null) });
	entitlements = await getLicenseEntitlements({});
	assert.deepEqual([entitlements.canCustomizeBranding, entitlements.canShareMailboxes, entitlements.canForwardEmail], [true, true, true]);
});

test("a Pro seat limit no longer caps accounts", async () => {
	run({ settings: settings("pro", "active", 3), enabled: 10 });
	const entitlements = await getLicenseEntitlements({});
	assert.equal(entitlements.plan, "pro");
	assert.equal(entitlements.accountSeatLimit, null);
	assert.equal(await getAccountSeatError({}), null);
});

test("a failed license read keeps accounts manageable", async () => {
	run({ settings: null, dbFails: true });
	const entitlements = await getLicenseEntitlements({});
	assert.equal(entitlements.canManageAccounts, true);
	assert.equal(entitlements.accountSeatLimit, null);
	assert.equal(entitlements.canShareMailboxes, false);
});
