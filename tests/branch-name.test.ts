import test from 'node:test'
import assert from 'node:assert/strict'
import { slugify, createBranchName } from '../src/branch-name'

test('slugify removes Hungarian accents, punctuation and repeated separators', () => {
  assert.equal(slugify('  Hibás leírások javítása!  '), 'hibas-leirasok-javitasa')
  assert.equal(slugify('Árvíztűrő tükörfúrógép / API_v2'), 'arvizturo-tukorfurogep-api-v2')
})

test('createBranchName combines the three inputs in the requested format', () => {
  assert.equal(createBranchName('feature', 'MED-131', 'Hibás leírások javítása'), 'feature/MED-131-hibas-leirasok-javitasa')
})

test('createBranchName stays empty until every input is valid', () => {
  assert.equal(createBranchName('feature', '', 'Title'), '')
  assert.equal(createBranchName('feature', 'MED-131', '!!!'), '')
  assert.equal(createBranchName('feature', 'MED/131', 'Title'), '')
})
