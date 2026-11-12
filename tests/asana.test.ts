import test from 'node:test'
import assert from 'node:assert/strict'
import { loadAsanaTasks } from '../src/asana'

test('reads all project pages and returns only the token owner’s open tasks', async () => {
  const first = { gid: '1', name: 'Első', completed: false, assignee: { gid: '42' }, custom_fields: [
    { name: 'Priority', display_value: 'High' },
    { name: 'Other ID', id_prefix: 'OTHER', display_value: 'OTHER-1' },
    { name: 'Task ID', display_value: 'MED-1' },
  ] }
  const second = { gid: '2', name: 'Második', completed: false, assignee: { gid: '42' } }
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
  assert.equal(urls[1].searchParams.get('completed_since'), 'now')
  assert.ok(urls[1].searchParams.get('opt_fields')?.split(',').includes('custom_fields.display_value'))
  assert.equal(urls[2].searchParams.get('offset'), 'next+/=')
  assert.equal(urls.length, 3)
  assert.ok(urls.every(url => url.origin === 'https://app.asana.com'))
})

test('stops before reading the project when the PAT is rejected', async () => {
  let calls = 0
  await assert.rejects(loadAsanaTasks('invalid', async () => {
    calls += 1
    return Response.json({}, { status: 401 })
  }), /token/i)
  assert.equal(calls, 1)
})
