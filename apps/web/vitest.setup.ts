import { vi } from 'vitest';

// Stub `server-only` so modules guarded by it can still be imported in
// node-environment unit tests. The guard exists to prevent client bundles
// from pulling in server-only code; in unit tests we always run server-side.
vi.mock('server-only', () => ({}));
