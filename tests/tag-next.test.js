import assert from 'node:assert/strict'
import {
	isNewerVersionTag,
	latestVersionTag,
	nextVersionTag,
} from '../scripts/next-version-tag.js'

assert.equal(nextVersionTag([]), 'v0.1')
assert.equal(nextVersionTag(['v0.1']), 'v0.2')
assert.equal(nextVersionTag(['v0.8']), 'v0.9')
assert.equal(nextVersionTag(['v0.9']), 'v1.0')
assert.equal(nextVersionTag(['v1.9']), 'v2.0')
assert.equal(nextVersionTag(['v0.9', 'v1.0', 'v1.2']), 'v1.3')
assert.equal(nextVersionTag(['draft', 'v0.3']), 'v0.4')
assert.throws(() => nextVersionTag(['v1.0.0']), /Expected vMAJOR\.MINOR/)
assert.equal(latestVersionTag(['draft', 'v0.9', 'v1.0', 'v1.2']), 'v1.2')
assert.equal(latestVersionTag(['draft']), null)
assert.equal(isNewerVersionTag('v1.0', 'v0.9'), true)
assert.equal(isNewerVersionTag('v0.9', 'v1.0'), false)
assert.equal(isNewerVersionTag('v1.0', 'dev'), false)

console.log('PASS next Docker version tag sequence')
