import test from 'node:test'
import assert from 'node:assert/strict'
import { copyText } from '../src/copy-text'

function legacyDocument(copySucceeds: boolean) {
  let copiedValue = ''
  let removed = false
  const textarea = {
    value: '',
    style: { position: '', opacity: '' },
    setAttribute() {},
    select() { copiedValue = this.value },
    remove() { removed = true },
  }
  const document = {
    // This test double implements only the DOM methods used by copyText.
    createElement() { return textarea as unknown as HTMLTextAreaElement },
    body: { appendChild<T extends Node>(node: T): T { return node } },
    execCommand(command: string) { assert.equal(command, 'copy'); return copySucceeds },
  }
  return { document, get copiedValue() { return copiedValue }, get removed() { return removed } }
}

test('copies through the Clipboard API when available', async () => {
  let copied = ''
  const navigator = { clipboard: { async writeText(value: string) { copied = value } } }
  assert.equal(await copyText('feature/MED-131-title', navigator, {}), true)
  assert.equal(copied, 'feature/MED-131-title')
})

test('uses the legacy copy command when Clipboard API is unavailable', async () => {
  const legacy = legacyDocument(true)
  assert.equal(await copyText('feature/MED-131-title', {}, legacy.document), true)
  assert.equal(legacy.copiedValue, 'feature/MED-131-title')
  assert.equal(legacy.removed, true)
})

test('reports failure when both browser copy methods fail', async () => {
  const legacy = legacyDocument(false)
  const navigator = { clipboard: { async writeText() { throw new Error('NotAllowedError') } } }
  assert.equal(await copyText('feature/MED-131-title', navigator, legacy.document), false)
  assert.equal(legacy.removed, true)
})
