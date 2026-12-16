import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';

const sessions = [
  ['Fix duplicate events in the activity feed', 26, 3],
  ['Add single-use password reset links', 42, 18],
  ['Cancel stale search requests', 16, 45],
  ['Migrate product images to WebP', 38, 90],
  ['Speed up the integration test suite', 54, 180],
  ['Support dark mode in email previews', 32, 360],
  ['Paginate the orders API', 18, 780],
  ['Restore keyboard navigation in dialogs', 24, 1500],
  ['Document the local development setup', 12, 3000]
];

for (const [name, count, minutes] of sessions) {
  const id = randomUUID();
  const time = Date.now() - minutes * 60_000;
  const timestamp = new Date(time).toISOString();
  const rows = [{type: 'session', version: 3, id, timestamp, cwd: process.cwd()}];

  const append = entry => {
    const index = rows.length;

    rows.push({
      id: String(index),
      parentId: index === 1 ? null : String(index - 1),
      timestamp,
      ...entry
    });
  };

  for (let i = 1; i <= count; i++) {
    const message =
      i % 2
        ? {role: 'user', content: name}
        : {role: 'assistant', content: [{type: 'text', text: 'Done.'}], stopReason: 'stop'};

    append({type: 'message', message: {...message, timestamp: time}});
  }

  append({type: 'session_info', name});

  await writeFile(
    path.join(process.argv[2], `${id}.jsonl`),
    `${rows.map(row => JSON.stringify(row)).join('\n')}\n`,
    {flag: 'wx'}
  );
}
