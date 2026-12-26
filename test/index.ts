import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import rename from '../app/index.ts';

const setup = (
  t: TestContext,
  stream = t.mock.fn<() => unknown>(),
  usage = t.mock.fn(),
  notify = t.mock.fn(),
): {
  stream: typeof stream;
  usage: typeof usage;
  notify: typeof notify;
  entries: object[];
  state: {name?: string; id: string; file: boolean; model: object | null; hasUI: boolean};
  emit: (key: string, event?: object) => void;
  exchange: (text: string, reply?: string) => void;
} => {
  const entries: {id?: string}[] = [];

  const state: {name?: string; id: string; file: boolean; model: object | null; hasUI: boolean} = {
    id: 'a',
    file: true,
    model: {},
    hasUI: true,
  };

  const on = t.mock.fn();
  const add = (data: object): number => entries.push({id: String(entries.length), ...data});

  rename({
    on,
    appendUsage: usage,
    getSessionName: () => state.name,
    appendEntry: (customType: string, data: object) => add({type: 'custom', customType, data}),
    setSessionName: (name: string) => {
      state.name = name;
      add({type: 'session_info', name, parentId: String(entries.length - 1)});
    },
  } as unknown as ExtensionAPI);

  return {
    state,
    entries,
    usage,
    notify,
    stream,
    emit(key, event = {}): void {
      const handler = on.mock.calls.find(c => c.arguments[0] === key)?.arguments[1];
      assert.ok(handler);

      handler(event, {
        hasUI: state.hasUI,
        get model(): object | null {
          return state.model;
        },
        ui: {notify},
        modelRegistry: {streamSimple: stream},
        sessionManager: {
          getSessionFile: () => state.file,
          getSessionId: () => state.id,
          getBranch: () => entries,
          getEntries: () => entries,
          getEntry: (id: string) => entries.find(e => e.id === id),
        },
      });
    },
    exchange(text, reply = 'answer'): void {
      add({type: 'message', message: {role: 'user', content: text}});

      add({
        type: 'message',
        message: {role: 'assistant', content: [{type: 'text', text: reply}], stopReason: 'stop'},
      });
    },
  };
};

const settled = 'agent_settled';
const start = 'session_start';

const tokens: Parameters<ExtensionAPI['appendUsage']>[0]['usage'] = {
  input: 10,
  output: 2,
  cacheRead: 0,
  cacheWrite: 0,
  totalTokens: 12,
  cost: {input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0},
};

const response = (text: string, stopReason = 'stop'): object => ({
  result: () => ({
    content: [{type: 'text', text}],
    provider: 'test',
    model: 'title',
    usage: tokens,
    stopReason,
  }),
});

test('names after two exchanges, normalizes titles and reviews once after five', async t => {
  const {emit, exchange, stream, state, usage, notify} = setup(t);
  emit(start);
  stream.mock.mockImplementation(() => response(' «Fix\nparser» '));
  exchange('a'.repeat(1100));
  emit(settled);
  assert.equal(stream.mock.callCount(), 0);
  exchange('two');
  emit(settled);
  await setImmediate();
  assert.equal(state.name, 'Fix parser');
  assert.match(JSON.stringify(stream.mock.calls[0]?.arguments), /\[…\]/u);
  assert.equal(notify.mock.callCount(), 1);
  emit('session_info_changed');
  emit(start, {reason: 'reload'});
  stream.mock.mockImplementation(() => response('KEEP'));

  for (const q of ['three', 'four', 'five', 'six']) {
    exchange(q);
    emit(settled);
    await setImmediate();
  }

  assert.equal(state.name, 'Fix parser');
  assert.equal(usage.mock.callCount(), 2);

  assert.deepEqual(usage.mock.calls[0]?.arguments[0], {
    kind: 'session-name',
    provider: 'test',
    model: 'title',
    usage: tokens,
  });

  assert.match(JSON.stringify(stream.mock.calls[1]?.arguments), /Current title: Fix parser/u);
});

test('resume and reload review only new exchanges and never overwrite manual names', async t => {
  const {emit, exchange, stream, state, entries} = setup(t);
  state.name = 'Old';
  state.hasUI = false;
  exchange('previous');
  emit(start, {reason: 'resume'});
  emit(start, {reason: 'reload'});
  stream.mock.mockImplementation(() => response('Updated'));

  for (let i = 0; i < 5; i++) {
    exchange(`new${i}`);
    emit(settled);
  }

  await setImmediate();
  assert.equal(state.name, 'Updated');
  assert.doesNotMatch(JSON.stringify(stream.mock.calls[0]?.arguments), /previous/u);
  entries.push({type: 'session_info', name: 'Manual'});
  emit('session_info_changed');
  emit(start);
  exchange('six');
  emit(settled);
  assert.equal(stream.mock.callCount(), 1);
});

test('long first turns qualify but cancellation, a different session and concurrent renaming discard late replies', async t => {
  t.mock.timers.enable({apis: ['Date'], now: 1});

  for (const reason of ['session_shutdown', 'session_tree', 'switch', 'manual', 'error']) {
    const {emit, exchange, stream, state} = setup(t);
    const pending = Promise.withResolvers<object>();
    stream.mock.mockImplementation(() => ({result: (): Promise<object> => pending.promise}));
    emit(start, {reason: 'resume'});
    emit('before_agent_start', {messageType: 'custom'});
    emit('before_agent_start', {messageType: 'user'});
    t.mock.timers.tick(60_000);
    exchange('work');
    emit(settled);
    assert.equal(stream.mock.callCount(), 1);

    if (reason === 'switch') {
      state.id = 'b';
    } else if (reason === 'manual') {
      state.name = 'Manual';
    } else if (reason !== 'error') {
      emit(reason);
    }

    pending.resolve({content: 'Late', stopReason: reason === 'error' ? 'error' : 'stop'});
    await setImmediate();
    assert.notEqual(state.name, 'Late');
  }
});

test('does not access the model after cancellation or when naming is disabled', t => {
  const {emit, state} = setup(t);
  const read = t.mock.fn();
  Object.defineProperty(state, 'model', {get: read});
  emit(start);
  emit(settled, {aborted: true});
  state.file = false;
  emit(start);
  emit(settled);
  assert.equal(read.mock.callCount(), 0);
});

test('does not request titles for incomplete, aborted, ephemeral or model-less sessions', t => {
  const {emit, exchange, state, stream, entries} = setup(t);
  emit(start);
  exchange('empty', '');
  emit(settled);
  exchange('1');
  exchange('2');
  emit(settled, {aborted: true});
  state.model = null;
  emit(settled);
  state.model = {};
  entries.push({type: 'message', message: {role: 'user', content: 'pending'}});
  emit(settled);
  entries.pop();
  state.file = false;
  emit(start);
  emit(settled);
  assert.equal(stream.mock.callCount(), 0);
});

test('ignores empty, identical and oversized responses and survives provider failures', async t => {
  for (const title of ['', 'Existing', 'x'.repeat(101), null]) {
    const {emit, stream, state, exchange} = setup(t);

    if (title === 'Existing') {
      state.name = title;
    }

    emit(start);

    stream.mock.mockImplementation(() => {
      if (title === null) {
        throw new Error('offline');
      }

      return response(title);
    });

    for (let i = 0; i < 5; i++) {
      exchange(String(i));
    }

    emit(settled);
    await setImmediate();
    assert.equal(state.name, title === 'Existing' ? title : undefined);
  }
});
