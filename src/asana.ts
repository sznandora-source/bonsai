const API = 'https://app.asana.com/api/1.0'
const PROJECT_GID = '1214108719577446'

interface AsanaProfile {
  gid: string
  name: string
}

export interface AsanaTask {
  gid: string
  name: string
  taskId: string
  due_on?: string | null
}

interface AsanaCustomField {
  name: string
  display_value?: string | null
  id_prefix?: string | null
  enabled?: boolean
}

interface AsanaTaskRecord extends Omit<AsanaTask, 'taskId'> {
  completed: boolean
  assignee: { gid: string } | null
  custom_fields?: AsanaCustomField[] | null
}

interface AsanaResponse<T> {
  data: T
  next_page?: { offset: string } | null
}

function getTaskId(task: AsanaTaskRecord): string {
  const fields = task.custom_fields?.filter(field => field.enabled !== false && field.display_value?.trim()) ?? []
  const taskId = fields.find(field => field.name.toLowerCase().replace(/[\s_-]+/g, '') === 'taskid')
  if (taskId) return taskId.display_value!.trim()
  const customIds = fields.filter(field => field.id_prefix)
  return customIds.length === 1 ? customIds[0].display_value!.trim() : task.gid
}

export async function loadAsanaTasks(token: string, fetcher: typeof fetch = fetch, signal?: AbortSignal) {
  async function get<T>(path: string, params: URLSearchParams) {
    let response: Response
    try {
      response = await fetcher(`${API}${path}?${params}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
        signal,
      })
    } catch {
      throw new Error('Az Asana nem érhető el. Ellenőrizd az internetkapcsolatot, és próbáld újra.')
    }
    if (response.status === 401) throw new Error('Az Asana nem fogadta el a tokent. Ellenőrizd a PAT-ot.')
    if (response.status === 403 || response.status === 404) throw new Error('Az Asana nem ad hozzáférést a kért adatokhoz. Ellenőrizd a projektjogosultságodat.')
    if (response.status === 429) throw new Error('Az Asana túl sok kérést kapott. Próbáld újra később.')
    if (!response.ok) throw new Error('Az Asana most nem tudta betölteni az adatokat. Próbáld újra később.')
    return await response.json() as AsanaResponse<T>
  }

  const { data: profile } = await get<AsanaProfile>('/users/me', new URLSearchParams({ opt_fields: 'gid,name' }))
  const params = new URLSearchParams({
    completed_since: 'now',
    limit: '100',
    opt_fields: 'gid,name,due_on,completed,assignee.gid,custom_fields.name,custom_fields.display_value,custom_fields.id_prefix,custom_fields.enabled',
  })
  const tasks: AsanaTask[] = []
  const offsets = new Set<string>()
  let offset: string | undefined
  do {
    if (offset) {
      if (offsets.has(offset)) throw new Error('Nem sikerült beolvasni az Asana-lista összes oldalát.')
      offsets.add(offset)
      params.set('offset', offset)
    }
    const page = await get<AsanaTaskRecord[]>(`/projects/${PROJECT_GID}/tasks`, params)
    for (const task of page.data) {
      if (task.completed === false && task.assignee?.gid === profile.gid) {
        tasks.push({ gid: task.gid, name: task.name, due_on: task.due_on, taskId: getTaskId(task) })
      }
    }
    offset = page.next_page?.offset
  } while (offset)

  return { profile, tasks }
}
