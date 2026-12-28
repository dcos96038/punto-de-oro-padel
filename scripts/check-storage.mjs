import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { del, get, BlobPreconditionFailedError } from "@vercel/blob";
import { readClub, writeClub } from "../app/storage.js";
const path = "checks/" + randomUUID() + ".json";
const state = { players: [], padding: "x".repeat(4096) };
const initial = await writeClub(path, state);
try {
  const original = await get(path, { access: "private", useCache: false });
  await new Response(original.stream).arrayBuffer();
  if (original.blob.etag.startsWith("W/")) {
    await assert.rejects(
      writeClub(path, state, original.blob.etag),
      BlobPreconditionFailedError,
    );
    console.log("Reproduced weak ETag rejection");
  }
  const first = await readClub(path);
  assert.deepEqual(first.state, state);
  const updated = { ...state, players: ["Test player"] };
  await writeClub(path, updated, first.etag);
  await assert.rejects(
    writeClub(path, state, first.etag),
    BlobPreconditionFailedError,
  );
  assert.deepEqual((await readClub(path)).state, updated);
  console.log("Large record saved and stale overwrite rejected");
} finally {
  await del(initial.url);
}
