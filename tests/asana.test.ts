import test from 'node:test'
import assert from 'node:assert/strict'
import { loadAsanaTaskDescription, loadAsanaTasks, parseAsanaDescription } from '../src/asana'

test('renders attachment links using fresh download URLs and escapes description HTML', async () => {
  const signal = new AbortController().signal
  let calls = 0
  const html = await parseAsanaDescription('example-token', '<script>alert(1)</script>\nhttps://app.asana.com/app/asana/-/get_asset?asset_id=123\nhttps://app.asana.com/app/asana/-/get_asset?asset_id=123', async (input, init) => {
    calls++
    assert.equal(String(input), 'https://app.asana.com/api/1.0/attachments/123?opt_fields=download_url')
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer example-token')
    assert.equal(init?.signal, signal)
    return Response.json({ data: { download_url: 'https://files.example/image.png?x=1&y=2' } })
  }, signal)
  assert.equal(html, '&lt;script&gt;alert(1)&lt;/script&gt;\n<a href="https://app.asana.com/app/asana/-/get_asset?asset_id=123" target="_blank" rel="noopener noreferrer"><img src="https://files.example/image.png?x=1&amp;y=2" alt="Asana csatolmány" />Asana csatolmány megnyitása</a>\n<a href="https://app.asana.com/app/asana/-/get_asset?asset_id=123" target="_blank" rel="noopener noreferrer"><img src="https://files.example/image.png?x=1&amp;y=2" alt="Asana csatolmány" />Asana csatolmány megnyitása</a>')
  assert.equal(calls, 1)
})

test('keeps unavailable attachments as links without losing the description', async () => {
  for (const response of [Response.json({}, { status: 403 }), Response.json({ data: { download_url: null } }), Response.json({ data: { download_url: 'javascript:alert(1)' } })]) {
    const html = await parseAsanaDescription('token', 'Kép: https://app.asana.com/app/asana/-/get_asset?asset_id=123', async () => response)
    assert.equal(html, 'Kép: <a href="https://app.asana.com/app/asana/-/get_asset?asset_id=123" target="_blank" rel="noopener noreferrer">Asana csatolmány megnyitása</a>')
  }
})

test('escapes attachment URL attributes and skips requests for plain descriptions', async () => {
  const html = await parseAsanaDescription('token', 'https://app.asana.com/app/asana/-/get_asset?asset_id=123', async () =>
    Response.json({ data: { download_url: 'https://files.example/image.png?name=" onerror="alert(1)' } }))
  assert.ok(html.includes('name=&quot; onerror=&quot;alert(1)'))
  assert.equal(await parseAsanaDescription('token', 'Első sor\nA & B < C', async () => { throw new Error('Unexpected API call') }), 'Első sor\nA &amp; B &lt; C')
})

test('fetches only the selected task description and preserves line breaks', async () => {
  const signal = new AbortController().signal
  const description = await loadAsanaTaskDescription('example-token', '42', async (input, init) => {
    const url = new URL(String(input))
    assert.equal(url.href, 'https://app.asana.com/api/1.0/tasks/42?opt_fields=notes')
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer example-token')
    assert.equal(init?.signal, signal)
    return Response.json({ data: { notes: 'Első sor\n\nMásodik sor' } })
  }, signal)
  assert.equal(description, 'Első sor\n\nMásodik sor')
  assert.equal(await loadAsanaTaskDescription('example-token', '43', async () =>
    Response.json({ data: { notes: '  \n ' } })), '')
})

test('reads all project pages and returns only the token owner’s open tasks', async () => {
  const first = { gid: '1', name: 'Első', completed: false, num_subtasks: 0, assignee: { gid: '42' }, custom_fields: [
    { name: 'Priority', display_value: 'High' },
    { name: 'Other ID', id_prefix: 'OTHER', display_value: 'OTHER-1' },
    { name: 'Task ID', display_value: 'MED-1' },
  ] }
  const second = { gid: '2', name: 'Második', completed: false, num_subtasks: 0, assignee: { gid: '42' } }
  const responses = [
    { data: { gid: '42', name: 'Anna' } },
    {
      data: [{ ...first, completed: true }, { ...first, assignee: { gid: '17' } }, { ...first, assignee: null }],
      next_page: { offset: 'next+/=' },
    },
    { data: [first, second], next_page: null },
  ]
  const urls: URL[] = []
  const fetcher: typeof fetch = async (input, init) => {
    urls.push(new URL(String(input)))
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer example-token')
    return Response.json(responses.shift())
  }
  const result = await loadAsanaTasks('example-token', fetcher)
  assert.equal(result.profile.name, 'Anna')
  assert.deepEqual(result.tasks.map(task => task.gid), ['1', '2'])
  assert.deepEqual(result.tasks.map(task => task.taskId), ['MED-1', '2'])
  assert.equal(urls[0].pathname, '/api/1.0/users/me')
  assert.equal(urls[1].pathname, '/api/1.0/projects/1214108719577446/tasks')
  assert.equal(urls[1].searchParams.has('completed_since'), false)
  assert.ok(urls[1].searchParams.get('opt_fields')?.split(',').includes('custom_fields.display_value'))
  assert.equal(urls[2].searchParams.get('offset'), 'next+/=')
  assert.equal(urls.length, 3)
  assert.ok(urls.every(url => url.origin === 'https://app.asana.com'))
})

test('includes and labels open subtasks of my project tasks without duplicating project entries', async () => {
  const owner = { gid: '42' }
  const other = { gid: '17' }
  const task = (gid: string, assignee: { gid: string } | null, num_subtasks = 0) =>
    ({ gid, name: gid, assignee, num_subtasks, completed: false })
  const duplicate = { ...task('duplicate', owner), parent: { gid: 'parent' } }
  const standalone = { ...task('standalone', owner), parent: { gid: 'other-parent', name: 'Másik főfeladat' } }
  const urls: URL[] = []
  const result = await loadAsanaTasks('example-token', async input => {
    const url = new URL(String(input))
    urls.push(url)
    if (url.pathname.endsWith('/users/me')) return Response.json({ data: owner })
    if (url.pathname.endsWith('/projects/1214108719577446/tasks')) {
      return Response.json({ data: [task('parent', owner, 4), duplicate, standalone, { ...task('other-parent', other, 1), name: 'Másik főfeladat' }] })
    }
    if (url.pathname.endsWith('/tasks/other-parent/subtasks')) {
      return Response.json({ data: [standalone] })
    }
    assert.equal(url.pathname, '/api/1.0/tasks/parent/subtasks')
    assert.equal(url.searchParams.has('completed_since'), false)
    if (url.searchParams.get('offset') === 'next') {
      return Response.json({ data: [task('unassigned', null), { ...task('closed', owner), completed: true }] })
    }
    return Response.json({ data: [duplicate, task('assigned-to-other', other)], next_page: { offset: 'next' } })
  })
  assert.deepEqual(Object.fromEntries(result.tasks.map(({ gid, isSubtask }) => [gid, isSubtask])), {
    parent: false, duplicate: true, standalone: true, 'assigned-to-other': true, unassigned: true,
  })
  assert.equal(result.tasks.length, 5)
  assert.deepEqual(result.tasks.map(task => task.parentName), [
    undefined, 'parent', 'Másik főfeladat', 'parent', 'parent',
  ])
  assert.equal(urls.length, 5)
})

test('includes my open subtasks under other or unassigned project parents', async () => {
  for (const assignee of [{ gid: '17' }, null]) {
    const owner = { gid: '42', name: 'Anna' }
    const task = (gid: string, assignedTo: { gid: string } | null, completed = false, num_subtasks = 0) =>
      ({ gid, name: gid, assignee: assignedTo, completed, num_subtasks })
    const result = await loadAsanaTasks('token', async input => {
      const url = new URL(String(input))
      if (url.pathname.endsWith('/users/me')) return Response.json({ data: owner })
      if (url.pathname.endsWith('/projects/1214108719577446/tasks')) {
        return Response.json({ data: [task('parent', assignee, false, 4)] })
      }
      assert.equal(url.pathname, '/api/1.0/tasks/parent/subtasks')
      const data = [task('mine', owner), task('other', { gid: '17' }), task('unassigned', null), task('closed', owner, true)]
      // Asana only returns requested optional fields.
      if (!url.searchParams.get('opt_fields')?.split(',').includes('assignee.gid')) {
        return Response.json({ data: data.map(({ assignee, ...rest }) => rest) })
      }
      return Response.json({ data })
    })
    assert.deepEqual(result.tasks.map(({ gid, isSubtask, parentName }) => [gid, isSubtask, parentName]), [
      ['mine', true, 'parent'],
    ])
  }
})

test('finds my nested subtasks through closed parents assigned to others', async () => {
  const owner = { gid: '42', name: 'Anna' }
  const other = { gid: '17' }
  const result = await loadAsanaTasks('token', async input => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/users/me')) return Response.json({ data: owner })
    if (url.pathname.endsWith('/projects/1214108719577446/tasks')) {
      return Response.json({ data: [{ gid: 'parent', name: 'parent', assignee: other, completed: true, num_subtasks: 1 }] })
    }
    if (url.pathname.endsWith('/tasks/parent/subtasks')) {
      return Response.json({ data: [{ gid: 'middle', name: 'middle', assignee: null, completed: true, num_subtasks: 1 }] })
    }
    assert.equal(url.pathname, '/api/1.0/tasks/middle/subtasks')
    return Response.json({ data: [{ gid: 'mine', name: 'mine', assignee: owner, completed: false, num_subtasks: 0 }] })
  })
  assert.deepEqual(result.tasks.map(task => [task.gid, task.isSubtask, task.parentName]), [['mine', true, 'middle']])
})

test('preserves all descendants of my project tasks regardless of project entry order', async () => {
  const owner = { gid: '42', name: 'Anna' }
  const other = { gid: '17' }
  const middle = { gid: 'middle', name: 'middle', assignee: other, completed: true, num_subtasks: 1 }
  const result = await loadAsanaTasks('token', async input => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/users/me')) return Response.json({ data: owner })
    if (url.pathname.endsWith('/projects/1214108719577446/tasks')) {
      return Response.json({ data: [middle, { gid: 'parent', name: 'parent', assignee: owner, completed: false, num_subtasks: 1 }] })
    }
    if (url.pathname.endsWith('/tasks/parent/subtasks')) return Response.json({ data: [middle] })
    assert.equal(url.pathname, '/api/1.0/tasks/middle/subtasks')
    return Response.json({ data: [{ gid: 'other-child', name: 'other-child', assignee: other, completed: false, num_subtasks: 0 }] })
  })
  assert.deepEqual(result.tasks.map(task => [task.gid, task.isSubtask, task.parentName]), [
    ['parent', false, undefined], ['other-child', true, 'middle'],
  ])
})

test('finds open descendants even if a parent is closed or the subtask is nested', async () => {
  const owner = { gid: '42', name: 'Anna' }
  const closed = (gid: string, assignee: typeof owner | null) =>
    ({ gid, name: gid, assignee, completed: true, num_subtasks: 1 })
  const result = await loadAsanaTasks('example-token', async input => {
    const url = new URL(String(input))
    if (url.pathname.endsWith('/users/me')) return Response.json({ data: owner })
    if (url.pathname.endsWith('/projects/1214108719577446/tasks')) {
      return Response.json({ data: url.searchParams.has('completed_since') ? [] : [closed('main', owner)] })
    }
    if (url.pathname.endsWith('/tasks/main/subtasks')) {
      return Response.json({ data: [closed('intermediate', null)] })
    }
    assert.equal(url.pathname, '/api/1.0/tasks/intermediate/subtasks')
    return Response.json({ data: [{ gid: 'open', name: 'Nyitott', completed: false, num_subtasks: 0 }] })
  })
  assert.deepEqual(result.tasks.map(task => [task.gid, task.isSubtask, task.parentName]), [['open', true, 'intermediate']])
})

test('stops before reading the project when the PAT is rejected', async () => {
  let calls = 0
  await assert.rejects(loadAsanaTasks('invalid', async () => {
    calls += 1
    return Response.json({}, { status: 401 })
  }), /token/i)
  assert.equal(calls, 1)
})
