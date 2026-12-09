import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * react-native-tvos adds these exports to 'react-native'; stock React Native
 * 0.86.3 has none of them, so on stock each reads as `undefined`.
 */
const TVOS_ONLY = [
  'TVEventControl',
  'TVEventHandler',
  'TVFocusGuideView',
  'TVMenuControl',
  'TVTextScrollView',
  'useTVEventHandler',
] as const;

const SRC = join(__dirname, '..', 'src');
const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? sourceFiles(join(dir, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(dir, entry.name)] : []
  );

/** Names each package's value imports bring in across src, so every one gets a stub. */
function importedNames(pkg: string): string[] {
  const names = new Set<string>();
  const pattern = new RegExp(`import\\s+(?!type\\b)\\{([^}]*)\\}\\s+from\\s+'${pkg}'`, 'g');
  for (const file of sourceFiles(SRC)) {
    for (const [, list] of readFileSync(file, 'utf8').matchAll(pattern)) {
      for (const part of list.split(',')) {
        const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0];
        if (name && !part.trim().startsWith('type ')) names.add(name);
      }
    }
  }
  return [...names];
}

/** Stands in for any native API: every property, call and `new` yields another stub. */
function stub(): any {
  return new Proxy(function () {}, {
    get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'then' ? undefined : stub()),
    apply: () => stub(),
    construct: () => stub(),
  });
}

const withStubs = (known: Record<string, unknown>) =>
  new Proxy(known, { get: (target, key) => (key in target ? target[key as string] : stub()) });

function reactNative({ tv }: { tv: boolean }) {
  const module: Record<string, unknown> = Object.fromEntries(importedNames('react-native').map(name => [name, stub()]));
  module.Platform = withStubs({ OS: 'ios', isTV: tv, Version: '26.0', select: (o: any) => ('ios' in o ? o.ios : o.native ?? o.default) });
  module.StyleSheet = withStubs({ create: (styles: object) => styles, flatten: (style: unknown) => style, hairlineWidth: 1 });
  module.Animated = withStubs({
    // As React Native 0.86.3 does: reading displayName throws for a missing component.
    createAnimatedComponent: (Component: { displayName?: string }) => {
      void (Component.displayName || 'Anonymous');
      return stub();
    },
  });
  for (const name of TVOS_ONLY) module[name] = tv ? stub() : undefined;
  return module;
}

const stubs = (pkg: string) => Object.fromEntries(importedNames(pkg).map(name => [name, stub()]));

describe('stock React Native', () => {
  beforeAll(() => {
    (globalThis as { __DEV__?: boolean }).__DEV__ = false;
    // Metro turns asset requires into module IDs; Node would parse the bytes as JS.
    const extensions = createRequire(__filename)('module')._extensions as Record<string, (module: { exports: unknown }) => void>;
    for (const ext of ['.png', '.gif', '.ttf']) extensions[ext] = module => { module.exports = 1; };
  });

  afterEach(() => {
    vi.resetModules();
    vi.doUnmock('react-native');
  });

  for (const pkg of ['expo-modules-core', 'expo-linear-gradient', 'expo-font']) vi.doMock(pkg, () => stubs(pkg));

  it('loads the player without the react-native-tvos exports', async () => {
    vi.doMock('react-native', () => reactNative({ tv: false }));
    const player = await import('../src/index');
    expect(player.MuxVideoView).toBeDefined();
    expect(player.useMuxVideoPlayer).toBeDefined();
  });

  it('reads TV-only exports only through the TV shim, so no other module can trip on them', () => {
    const offenders = sourceFiles(SRC)
      .filter(file => !file.endsWith(join('tv', 'tvos.ts')))
      .filter(file => {
        const text = readFileSync(file, 'utf8');
        const valueImports = [...text.matchAll(/import\s+(?!type\b)(\{[^}]*\}|\*\s+as\s+\w+)\s+from\s+'react-native'/g)].map(m => m[1]);
        return valueImports.some(list => list.startsWith('*') || TVOS_ONLY.some(name => new RegExp(`(^|[{,\\s])${name}\\b`).test(list)));
      })
      .map(file => file.slice(SRC.length + 1));
    expect(offenders).toEqual([]);
  });

  it('keeps the react-native-tvos components and remote handler on TV', async () => {
    const tvos = reactNative({ tv: true });
    vi.doMock('react-native', () => tvos);
    const shim = await import('../src/tv/tvos');
    expect(shim.TVFocusGuideView).toBe(tvos.TVFocusGuideView);
    expect(shim.useTVEventHandler).toBe(tvos.useTVEventHandler);
  });
});
