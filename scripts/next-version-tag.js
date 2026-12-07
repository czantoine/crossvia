export function parseVersionTag(tag) {
  const match = tag.match(/^v(0|[1-9]\d*)\.([0-9])$/)
  return match ? { major: Number(match[1]), minor: Number(match[2]) } : null
}

export function latestVersionTag(tags) {
  const versions = tags
    .map((tag) => ({ tag, version: parseVersionTag(tag) }))
    .filter(({ version }) => version)

  versions.sort((left, right) =>
    left.version.major - right.version.major || left.version.minor - right.version.minor,
  )
  return versions[versions.length - 1]?.tag ?? null
}

export function isNewerVersionTag(candidate, current) {
  const candidateVersion = parseVersionTag(candidate)
  const currentVersion = parseVersionTag(current)
  if (!candidateVersion || !currentVersion) return false
  return candidateVersion.major > currentVersion.major
    || (candidateVersion.major === currentVersion.major && candidateVersion.minor > currentVersion.minor)
}

export function nextVersionTag(tags) {
  const versions = tags
    .filter((tag) => /^v\d/.test(tag))
    .map((tag) => {
      const version = parseVersionTag(tag)
      if (!version) {
        throw new Error(`Unsupported version tag "${tag}". Expected vMAJOR.MINOR with MINOR from 0 to 9.`)
      }
      return { tag, ...version }
    })

  if (versions.length === 0) return 'v0.1'

  versions.sort((left, right) => left.major - right.major || left.minor - right.minor)
  const latest = versions[versions.length - 1]
  const nextMajor = latest.minor === 9 ? latest.major + 1 : latest.major
  const nextMinor = latest.minor === 9 ? 0 : latest.minor + 1
  return `v${nextMajor}.${nextMinor}`
}
