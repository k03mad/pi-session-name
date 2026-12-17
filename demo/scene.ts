import {mkdir} from 'node:fs/promises';
import path from 'node:path';

import sessions from './sessions.ts';

const setup = async ({agent, cwd}: {agent: string; cwd: string}): Promise<string[]> => {
  const directory = path.join(agent, 'sessions');
  await mkdir(directory);
  await sessions(directory, cwd);
  return ['--session-dir', directory, '--resume'];
};

export default [
  {
    cols: 97,
    rows: 21,
    marker: 'Document the local development setup',
    skipExtension: true,
    hideFooter: true,
    setup,
  },
];
