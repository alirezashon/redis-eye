import type { RedisEyeRequest } from "./contracts.mjs";
const doc = document.documentElement;
export async function rpc<T>(
  body: RedisEyeRequest,
): Promise<T & { elapsed: number }> {
  let response: Response;
  try {
    response = await fetch(doc.dataset.root + "/rpc", {
      method: "POST",
      headers: { "content-type": "application/json", "x-redis-eye": "1" },
      body: JSON.stringify(body),
      credentials: "same-origin",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
  } catch {
    throw new Error(body.action === "write" ? "unknownOutcome" : "offline");
  }
  if (
    response.status === 401 ||
    (response.status === 403 &&
      !response.headers.get("content-type")?.includes("application/json"))
  )
    throw new Error("unauthorized");
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw new Error(
      body.action === "write" && (!data || response.status >= 500)
        ? "unknownOutcome"
        : data?.error || "offline",
    );
  return data;
}
