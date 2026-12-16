globalThis.setTimeout = ((callback: () => void) => {
  callback()
  return 0
}) as unknown as typeof setTimeout
