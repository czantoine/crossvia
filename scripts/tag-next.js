import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { nextVersionTag } from './next-version-tag.js'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function git(args, options = {}) {
  const output = execFileSync('git', args, {
    cwd: projectRoot,
    encoding: 'utf8',
    ...options,
  })
  return output ? output.trim() : ''
}

function createNextTag() {
  const branch = git(['branch', '--show-current'])
  if (branch !== 'main') throw new Error(`Switch to main before tagging (current branch: ${branch || 'detached HEAD'}).`)

  if (git(['status', '--porcelain'])) {
    throw new Error('Commit or discard all changes before creating a version tag.')
  }

  git(['fetch', 'origin', '--tags'], { stdio: 'inherit' })
  const localHead = git(['rev-parse', 'HEAD'])
  const remoteHead = git(['rev-parse', 'refs/remotes/origin/main'])
  if (localHead !== remoteHead) {
    throw new Error('Push main and fast-forward your local branch before creating a version tag.')
  }

  const tags = git(['tag', '--list', 'v[0-9]*'])
    .split(/\r?\n/)
    .filter(Boolean)
  const nextTag = nextVersionTag(tags)
  if (tags.includes(nextTag)) throw new Error(`Tag ${nextTag} already exists.`)

  git(['tag', '-a', nextTag, '-m', nextTag], { stdio: 'inherit' })
  try {
    git(['push', 'origin', nextTag], { stdio: 'inherit' })
  } catch (error) {
    console.error(`Tag ${nextTag} exists locally but could not be pushed. Retry with: git push origin ${nextTag}`)
    throw error
  }

  console.log(`Pushed ${nextTag}. The workflow will publish the matching Docker image and create its GitHub Release after checks pass.`)
}

try {
  createNextTag()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
