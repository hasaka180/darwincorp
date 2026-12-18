import { getStore } from "@netlify/blobs";

// Deletes the Maps checker's short-lived records (visitor limits and unfinished
// listing searches) once their UTC day is over. Reports are kept so links work.
export default async () => {
  const store = getStore("maps-checker");
  const today = new Date().toISOString().slice(0, 10);
  const { blobs } = await store.list({ prefix: "tmp/" });
  const old = blobs.filter((b) => b.key.split("/")[1] < today);
  for (let i = 0; i < old.length; i += 20) {
    await Promise.all(old.slice(i, i + 20).map((b) => store.delete(b.key)));
  }
  console.log(`maps-cleanup: deleted ${old.length} of ${blobs.length}`);
};

export const config = { schedule: "30 0 * * *" };
