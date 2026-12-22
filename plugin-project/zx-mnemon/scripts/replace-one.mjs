export function replaceOne(source, before, after) {
  const first = source.indexOf(before)
  if (first === -1 || source.indexOf(before, first + before.length) !== -1) {
    throw new Error('The pinned upstream source no longer has one patch target: ' + before.slice(0, 100))
  }
  return source.slice(0, first) + after + source.slice(first + before.length)
}
