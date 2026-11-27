const API = "https://app.asana.com/api/1.0";
const SUBTASK_CONCURRENCY = 5;
const TASK_FIELDS =
  "gid,name,due_on,completed,custom_fields.name,custom_fields.display_value,custom_fields.id_prefix,custom_fields.enabled";

interface AsanaProfile {
  gid: string;
  name: string;
}

export interface AsanaLoadProgress {
  phase: "profile" | "project" | "subtasks";
  projectTasks: number;
  completedParents: number;
  totalParents: number;
}

interface AsanaLoadOptions {
  projectGid: string;
  onProgress?: (progress: AsanaLoadProgress) => void;
}

export interface AsanaTask {
  gid: string;
  name: string;
  taskId: string;
  isSubtask: boolean;
  parentName?: string;
  due_on?: string | null;
}

interface AsanaCustomField {
  name: string;
  display_value?: string | null;
  id_prefix?: string | null;
  enabled?: boolean;
}

interface AsanaTaskRecord extends Omit<
  AsanaTask,
  "taskId" | "isSubtask" | "parentName"
> {
  completed: boolean;
  assignee?: { gid: string } | null;
  parent?: { gid: string; name?: string } | null;
  num_subtasks?: number;
  custom_fields?: AsanaCustomField[] | null;
}

interface AsanaResponse<T> {
  data: T;
  next_page?: { offset: string } | null;
}

function getTaskId(task: AsanaTaskRecord): string {
  const fields =
    task.custom_fields?.filter(
      (field) => field.enabled !== false && field.display_value?.trim(),
    ) ?? [];
  const taskId = fields.find(
    (field) => field.name.toLowerCase().replace(/[\s_-]+/g, "") === "taskid",
  );
  if (taskId) return taskId.display_value!.trim();
  const customIds = fields.filter((field) => field.id_prefix);
  return customIds.length === 1 ? customIds[0].display_value!.trim() : task.gid;
}

function toTask(
  task: AsanaTaskRecord,
  isSubtask: boolean,
  parentName?: string,
): AsanaTask {
  return {
    gid: task.gid,
    name: task.name,
    due_on: task.due_on,
    taskId: getTaskId(task),
    isSubtask,
    parentName,
  };
}

function asanaClient(
  token: string,
  fetcher: typeof fetch,
  signal?: AbortSignal,
) {
  return async function get<T>(path: string, params: URLSearchParams) {
    signal?.throwIfAborted();
    let response: Response;
    try {
      response = await fetcher(`${API}${path}?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        credentials: "omit",
        cache: "no-store",
        signal,
      });
    } catch {
      signal?.throwIfAborted();
      throw new Error(
        "Az Asana nem érhető el. Ellenőrizd az internetkapcsolatot, és próbáld újra.",
      );
    }
    if (response.status === 401)
      throw new Error("Az Asana nem fogadta el a tokent. Ellenőrizd a PAT-ot.");
    if (response.status === 403 || response.status === 404)
      throw new Error(
        "Az Asana nem ad hozzáférést a kért adatokhoz. Ellenőrizd a projektjogosultságodat.",
      );
    if (response.status === 429)
      throw new Error("Az Asana túl sok kérést kapott. Próbáld újra később.");
    if (!response.ok)
      throw new Error(
        "Az Asana most nem tudta betölteni az adatokat. Próbáld újra később.",
      );
    return (await response.json()) as AsanaResponse<T>;
  };
}

export async function loadAsanaTaskDescription(
  token: string,
  gid: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
) {
  const get = asanaClient(token, fetcher, signal);
  const { data } = await get<{ notes?: string | null }>(
    `/tasks/${encodeURIComponent(gid)}`,
    new URLSearchParams({ opt_fields: "notes" }),
  );
  return data.notes?.trim() ?? "";
}

// Returns escaped HTML: only generated image/link tags are rendered as markup.
export async function parseAsanaDescription(
  token: string,
  description: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<string> {
  const imageUrlRegex =
    /https:\/\/app\.asana\.com\/app\/asana\/-\/get_asset\?asset_id=([0-9]+)\b/g;
  const matches = [...description.matchAll(imageUrlRegex)];
  const get = asanaClient(token, fetcher, signal);
  const downloadUrls = new Map<string, string>();
  const escapeHtml = (text: string) =>
    text.replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char]!,
    );

  // Fetch each attachment once per description; signed URLs are never persisted.
  await Promise.all(
    [...new Set(matches.map((match) => match[1]!))].map(async (gid) => {
      try {
        const { data } = await get<{ download_url?: string | null }>(
          `/attachments/${gid}`,
          new URLSearchParams({ opt_fields: "download_url" }),
        );
        if (
          data.download_url &&
          new URL(data.download_url).protocol === "https:"
        ) {
          downloadUrls.set(gid, data.download_url);
        }
      } catch {
        // A missing attachment must not hide the rest of the task description.
      }
    }),
  );
  signal?.throwIfAborted();

  let html = "";
  let cursor = 0;
  for (const match of matches) {
    html += escapeHtml(description.slice(cursor, match.index));
    const downloadUrl = downloadUrls.get(match[1]!);
    const image = downloadUrl
      ? `<img src="${escapeHtml(downloadUrl)}" alt="Asana csatolmány" />`
      : "";
    html += `<a href="${escapeHtml(match[0])}" target="_blank" rel="noopener noreferrer">${image}Asana csatolmány megnyitása</a>`;
    cursor = match.index! + match[0].length;
  }
  return html + escapeHtml(description.slice(cursor));
}

export async function loadAsanaTasks(
  token: string,
  fetcher: typeof fetch = fetch,
  signal?: AbortSignal,
  options?: AsanaLoadOptions,
) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener("abort", abort, { once: true });
  try {
    return await loadAsanaTasksWithSignal(token, fetcher, controller.signal, options);
  } catch (error) {
    // A failed load must not leave sibling requests running behind a retry.
    controller.abort();
    throw error;
  } finally {
    signal?.removeEventListener("abort", abort);
  }
}

async function loadAsanaTasksWithSignal(
  token: string,
  fetcher: typeof fetch,
  signal: AbortSignal,
  options?: AsanaLoadOptions,
) {
  const projectGid = options?.projectGid?.trim();
  if (!projectGid)
    throw new Error("Hiányzik az Asana-projekt azonosítója a konfigurációból.");
  const get = asanaClient(token, fetcher, signal);
  let stopped = false;
  let failure: unknown;
  const progress: AsanaLoadProgress = {
    phase: "profile",
    projectTasks: 0,
    completedParents: 0,
    totalParents: 0,
  };
  const reportProgress = () => {
    if (!stopped && !signal?.aborted) options?.onProgress?.({ ...progress });
  };
  reportProgress();

  async function* listTasks(path: string, query: Record<string, string>) {
    const params = new URLSearchParams({ limit: "100", ...query });
    const offsets = new Set<string>();
    let offset: string | undefined;
    do {
      signal?.throwIfAborted();
      if (stopped) return;
      if (offset) {
        if (offsets.has(offset))
          throw new Error(
            "Nem sikerült beolvasni az Asana-lista összes oldalát.",
          );
        offsets.add(offset);
        params.set("offset", offset);
      }
      const page = await get<AsanaTaskRecord[]>(path, params);
      signal?.throwIfAborted();
      yield* page.data;
      offset = page.next_page?.offset;
    } while (offset);
  }

  const { data: profile } = await get<AsanaProfile>(
    "/users/me",
    new URLSearchParams({ opt_fields: "gid,name" }),
  );
  const tasks = new Map<string, AsanaTask>();
  const parents = new Map<string, string>();
  const children = new Map<string, string[]>();
  const visible = new Set<string>();
  const includeDescendants = new Set<string>();
  progress.phase = "project";
  reportProgress();
  for await (const task of listTasks(
    `/projects/${encodeURIComponent(projectGid)}/tasks`,
    { opt_fields: `${TASK_FIELDS},assignee.gid,parent.gid,parent.name,num_subtasks` },
  )) {
    progress.projectTasks++;
    // A completed parent can still have open subtasks.
    if (task.num_subtasks !== 0) parents.set(task.gid, task.name);
    progress.totalParents = parents.size;
    reportProgress();
    if (task.assignee?.gid !== profile.gid) continue;
    visible.add(task.gid);
    includeDescendants.add(task.gid);
    if (task.completed === false)
      tasks.set(
        task.gid,
        toTask(task, Boolean(task.parent), task.parent?.name?.trim()),
      );
  }

  const queue = [...parents.keys()];
  const mergeOrder = new Set(queue);
  const subtaskLists = new Map<string, AsanaTaskRecord[]>();
  let nextParent = 0;
  progress.phase = "subtasks";
  reportProgress();

  async function readSubtasks(gid: string) {
    try {
      signal.throwIfAborted();
      const records: AsanaTaskRecord[] = [];
      for await (const task of listTasks(
        `/tasks/${encodeURIComponent(gid)}/subtasks`,
        { opt_fields: `${TASK_FIELDS},assignee.gid,num_subtasks` },
      )) {
        records.push(task);
        if (task.num_subtasks !== 0 && !parents.has(task.gid)) {
          parents.set(task.gid, task.name);
          queue.push(task.gid);
          progress.totalParents = queue.length;
          reportProgress();
        }
      }
      if (stopped) return;
      signal.throwIfAborted();
      subtaskLists.set(gid, records);
      progress.completedParents++;
      reportProgress();
    } catch (error) {
      if (!stopped) failure = error;
      stopped = true;
      throw error;
    }
  }

  const active = new Set<Promise<void>>();
  while (nextParent < queue.length || active.size) {
    if (stopped) throw failure;
    signal.throwIfAborted();
    while (
      !stopped && nextParent < queue.length && active.size < SUBTASK_CONCURRENCY
    ) {
      const gid = queue[nextParent++]!;
      const request = readSubtasks(gid).finally(() => active.delete(request));
      active.add(request);
    }
    await Promise.race(active);
  }
  // A sibling can fail in the same microtask turn in which another request wins the race.
  if (stopped) throw failure;

  // Merge in discovery order so network timing cannot reorder the task picker.
  for (const gid of mergeOrder) {
    const name = parents.get(gid)!;
    const childGids: string[] = [];
    children.set(gid, childGids);
    for (const task of subtaskLists.get(gid) ?? []) {
      if (parents.has(task.gid)) mergeOrder.add(task.gid);
      childGids.push(task.gid);
      if (task.assignee?.gid === profile.gid) visible.add(task.gid);
      if (task.completed !== false) continue;
      const existing = tasks.get(task.gid);
      const parentName = name.trim() || existing?.parentName;
      tasks.set(
        task.gid,
        existing
          ? { ...existing, isSubtask: true, parentName }
          : toTask(task, true, parentName),
      );
    }
  }

  // Resolve visibility after discovery so project entry order cannot hide descendants.
  // My project tasks retain all descendants; other trees contribute only my tasks.
  for (const gid of includeDescendants) {
    visible.add(gid);
    for (const childGid of children.get(gid) ?? [])
      includeDescendants.add(childGid);
  }

  return {
    profile,
    tasks: [...tasks.values()].filter((task) => visible.has(task.gid)),
  };
}
