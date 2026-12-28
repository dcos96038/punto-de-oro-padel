import { get, put } from "@vercel/blob";

export async function readClub(path) {
  // Compressed responses carry a weak ETag that cannot satisfy If-Match.
  const blob = await get(path, {
    access: "private",
    useCache: false,
    headers: { "Accept-Encoding": "identity" },
  });
  if (!blob) return null;
  if (!blob.blob.etag || blob.blob.etag.startsWith("W/"))
    throw Error("Missing strong storage validator");
  return {
    state: await new Response(blob.stream).json(),
    etag: blob.blob.etag,
  };
}

export function writeClub(path, state, etag) {
  return put(path, JSON.stringify(state), {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/json",
    allowOverwrite: !!etag,
    ifMatch: etag,
  });
}
