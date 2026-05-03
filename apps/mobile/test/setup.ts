(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean; __DEV__?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

(globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__ = false;

const originalConsoleError = console.error;

console.error = (...args: unknown[]) => {
  const [firstArg] = args;

  if (typeof firstArg === 'string') {
    if (firstArg.includes('react-test-renderer is deprecated')) return;
    if (firstArg.includes('The current testing environment is not configured to support act'))
      return;
  }

  originalConsoleError(...args);
};
