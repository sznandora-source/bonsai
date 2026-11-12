const API = 'https://app.asana.com/api/1.0'
const PROJECT_GID = '1214108719577446'

interface AsanaProfile {
  gid: string
  name: string
}

export interface AsanaTask {
  gid: string
  name: string
  custom_id?: string | null
  due_on?: string | null
  completed: boolean
  assignee: { gid: string } | null
}

interface AsanaResponse<T> {
  data: T
  next_page?: { offset: string } | null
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
    opt_fields: 'gid,name,custom_id,due_on,completed,assignee.gid',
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
    const page = await get<AsanaTask[]>(`/projects/${PROJECT_GID}/tasks`, params)
    tasks.push(...page.data.filter(task => task.completed === false && task.assignee?.gid === profile.gid))
    offset = page.next_page?.offset
  } while (offset)

  return { profile, tasks }
}
