// Liste les fils de T3 Code Raphael qui travaillent encore, un titre par ligne. Lecture seule.
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeSqlite from "node:sqlite";

const db = new NodeSqlite.DatabaseSync(
  NodePath.join(NodeOS.homedir(), ".t3-personal", "userdata", "statev2.sqlite"),
  {
    readOnly: true,
  },
);
const threads = new Map(
  db
    .prepare("select payload_json from orchestration_v2_projection_threads")
    .all()
    .map((row) => JSON.parse(row.payload_json))
    .filter((thread) => !thread.deletedAt && !thread.archivedAt)
    .map((thread) => [thread.id, thread]),
);
const busy = new Set(
  db
    .prepare(
      "select thread_id from orchestration_v2_projection_runs where status in ('preparing', 'queued', 'starting', 'running')",
    )
    .all()
    .map((row) => row.thread_id),
);
for (const row of db
  .prepare("select payload_json from orchestration_v2_projection_provider_threads")
  .all()) {
  const provider = JSON.parse(row.payload_json);
  if (provider.pendingBackgroundTasks?.length > 0) busy.add(provider.appThreadId);
}
db.close();
for (const id of busy) {
  const thread = threads.get(id);
  if (thread) console.log(thread.title.replace(/\s+/g, " ").slice(0, 70));
}
