import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PACKAGE_ID = 'dsh-agent-cards';

const NAME_MAX = 180;

/**
 * Reject anything that could escape the data directory, then normalise the
 * remaining characters. Every user-supplied name goes through this.
 */
export function safeName(raw) {
  if (typeof raw !== 'string' || raw.length === 0) {
    throw Object.assign(new Error('invalid_filename'), { code: 'invalid_filename' });
  }
  const normalised = raw.replace(/\\/g, '/');
  const base = path.basename(normalised);
  if (base !== raw || base === '.' || base === '..' || raw.includes('\0')) {
    throw Object.assign(new Error('invalid_filename'), { code: 'invalid_filename' });
  }
  const cleaned = base.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, NAME_MAX);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw Object.assign(new Error('invalid_filename'), { code: 'invalid_filename' });
  }
  return cleaned;
}

function homeDir(explicit) {
  return explicit || process.env.DSH_AGENT_CARDS_HOME || os.homedir();
}

/**
 * The plugin owns exactly one directory: `<home>/.dsh/dsh-agent-cards`.
 * It never writes to `~/.dsh` itself, so a neighbour plugin (for example the
 * memory plugin, which does keep files directly under `~/.dsh`) cannot collide
 * with us and we cannot damage its data.
 */
export function createPaths(explicitHome) {
  const root = path.resolve(homeDir(explicitHome), '.dsh', PACKAGE_ID);

  const api = {
    root,
    ensure() {
      fs.mkdirSync(root, { recursive: true });
      return root;
    },
    file(name) {
      return path.join(root, safeName(name));
    }
  };
  return api;
}

export const paths = createPaths();
