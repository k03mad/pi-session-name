import assert from 'node:assert/strict';
import {test, type TestContext} from 'node:test';
import {setImmediate} from 'node:timers/promises';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';

import rename from '../app/index.ts';

const setup = (
  t: TestContext,
  stream = t.mock.fn<
    (
      _model: unknown,
      context: {messages: {content: {text: string}[]}[]},
      options: {signal: AbortSignal},
    ) => unknown
  >(),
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

const result = (text: string, stopReason = 'stop', usage = tokens): object => ({
  content: [{type: 'text', text}],
  provider: 'test',
  model: 'title',
  usage,
  stopReason,
});

const response = (text: string): object => ({result: () => result(text)});

test('waits for a second short exchange', t => {
  const {emit, exchange, stream} = setup(t);
  emit(start);
  stream.mock.mockImplementation(() => response(' «Fix\nparser» '));
  exchange('a'.repeat(1100));

  emit(settled);

  assert.equal(stream.mock.callCount(), 0);
});

test('normalizes the title after two exchanges', async t => {
  const {emit, exchange, stream, state, notify} = setup(t);
  emit(start);
  stream.mock.mockImplementation(() => response(' «Fix\nparser» '));
  exchange('a'.repeat(1100));
  emit(settled);
  exchange('two');
  emit(settled);

  await setImmediate();

  assert.equal(state.name, 'Fix parser');
  assert.match(JSON.stringify(stream.mock.calls[0]?.arguments), /\[…\]/u);
  assert.equal(notify.mock.callCount(), 1);
});

test('reviews an automatic title exactly once after reload', async t => {
  const {emit, exchange, stream, state, usage} = setup(t);
  emit(start);
  stream.mock.mockImplementation(() => response(' «Fix\nparser» '));
  exchange('a'.repeat(1100));
  emit(settled);
  exchange('two');
  emit(settled);
  await setImmediate();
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

test('reviews only exchanges since resume', async t => {
  const {emit, exchange, stream, state} = setup(t);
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
});

test('does not replace a manual title after restart', async t => {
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
  entries.push({type: 'session_info', name: 'Manual'});
  emit('session_info_changed');
  emit(start);
  exchange('six');

  emit(settled);

  assert.equal(stream.mock.callCount(), 1);
});

for (const event of ['session_info_changed', start]) {
  test(`preserves a manual title across ${event}`, async t => {
    const {emit, entries, exchange, state, stream} = setup(t);
    emit(start);
    stream.mock.mockImplementationOnce(() => response('Early'));
    exchange('one');
    exchange('two');
    emit(settled);
    await setImmediate();
    assert.equal(state.name, 'Early');
    state.name = 'Manual';
    entries.push({type: 'session_info', name: state.name, parentId: String(entries.length - 1)});
    emit(event, event === start ? {reason: 'reload'} : {});
    stream.mock.mockImplementation(() => response('Updated'));

    for (const question of ['three', 'four', 'five']) {
      exchange(question);
      emit(settled);
    }

    await setImmediate();
    assert.equal(stream.mock.callCount(), 1);
    assert.equal(state.name, 'Manual');
  });
}

test('sends only user messages and final visible answers to the naming model', async t => {
  const {emit, entries, exchange, stream} = setup(t);
  emit(start);

  entries.push(
    {type: 'message', message: {role: 'user', content: 'first question'}},
    {
      type: 'message',
      message: {
        role: 'assistant',
        stopReason: 'toolUse',
        content: [
          {type: 'text', text: 'intermediate'},
          {type: 'toolCall', id: 'tool', name: 'read', arguments: {path: 'internal-path'}},
        ],
      },
    },
    {
      type: 'message',
      message: {
        role: 'toolResult',
        toolCallId: 'tool',
        toolName: 'read',
        content: [{type: 'text', text: 'private output'}],
      },
    },
    {
      type: 'message',
      message: {
        role: 'assistant',
        stopReason: 'stop',
        content: [
          {type: 'thinking', thinking: 'hidden reasoning'},
          {type: 'text', text: 'first answer'},
        ],
      },
    },
  );

  exchange('second question', 'second answer');
  stream.mock.mockImplementation(() => response('Title'));
  emit(settled);
  await setImmediate();
  const context = stream.mock.calls[0]?.arguments[1];

  const prompt = context?.messages[0]?.content[0]?.text;

  assert.ok(prompt);
  assert.match(prompt, /first question.*first answer.*second question.*second answer/su);

  assert.doesNotMatch(
    JSON.stringify(context),
    /intermediate|internal-path|private output|hidden reasoning/u,
  );
});

test('review cancels the early title but accounts for both requests in the same session', async t => {
  const {emit, exchange, state, stream, usage, notify} = setup(t);
  const early = Promise.withResolvers<object>();
  const review = Promise.withResolvers<object>();
  stream.mock.mockImplementationOnce(() => ({result: (): Promise<object> => early.promise}));
  stream.mock.mockImplementationOnce(() => ({result: (): Promise<object> => review.promise}), 1);
  emit(start);
  exchange('one');
  exchange('two');
  emit(settled);
  const signal = stream.mock.calls[0]?.arguments[2].signal;

  assert.equal(signal?.aborted, false);

  for (const question of ['three', 'four', 'five']) {
    exchange(question);
    emit(settled);
  }

  assert.equal(stream.mock.callCount(), 2);
  assert.ok(signal.aborted);

  early.resolve(result('Early'));

  await setImmediate();

  assert.equal(state.name, undefined);
  assert.equal(notify.mock.callCount(), 0);
  assert.equal(usage.mock.callCount(), 1);
  assert.deepEqual(usage.mock.calls[0]?.arguments[0].usage, tokens);

  const reviewed = {...tokens, input: 20, totalTokens: 22};
  review.resolve(result('Updated', 'stop', reviewed));

  await setImmediate();

  assert.equal(state.name, 'Updated');
  assert.equal(notify.mock.callCount(), 1);
  assert.equal(usage.mock.callCount(), 2);
  assert.deepEqual(usage.mock.calls[1]?.arguments[0].usage, reviewed);
});

for (const reason of ['session_shutdown', 'session_tree', 'switch', 'manual', 'error', 'aborted']) {
  test(`discards a late title after ${reason}`, async t => {
    t.mock.timers.enable({apis: ['Date'], now: 1});

    const {emit, exchange, stream, state, usage} = setup(t);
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
    } else if (reason.startsWith('session_')) {
      emit(reason);
    }

    const empty = {...tokens, input: 0, output: 0, totalTokens: 0};
    const stop = reason === 'error' || reason === 'aborted' ? reason : 'stop';
    pending.resolve(result('Late', stop, reason === 'error' ? empty : tokens));
    await setImmediate();
    assert.notEqual(state.name, 'Late');
    assert.equal(usage.mock.callCount(), reason === 'switch' || reason === 'error' ? 0 : 1, reason);
  });
}

test('does not read the model after cancellation', t => {
  const {emit, state} = setup(t);
  const read = t.mock.fn();
  Object.defineProperty(state, 'model', {get: read});
  emit(start);

  emit(settled, {aborted: true});

  assert.equal(read.mock.callCount(), 0);
});

test('does not read the model when naming is disabled', t => {
  const {emit, state} = setup(t);
  const read = t.mock.fn();
  Object.defineProperty(state, 'model', {get: read});
  state.file = false;
  emit(start);

  emit(settled);

  assert.equal(read.mock.callCount(), 0);
});

test('ignores an empty answer', t => {
  const {emit, exchange, stream} = setup(t);
  emit(start);
  exchange('empty', '');

  emit(settled);

  assert.equal(stream.mock.callCount(), 0);
});

test('skips an aborted turn', t => {
  const {emit, exchange, stream} = setup(t);
  emit(start);
  exchange('1');
  exchange('2');

  emit(settled, {aborted: true});

  assert.equal(stream.mock.callCount(), 0);
});

test('skips naming without a model', t => {
  const {emit, exchange, state, stream} = setup(t);
  emit(start);
  exchange('1');
  exchange('2');
  state.model = null;

  emit(settled);

  assert.equal(stream.mock.callCount(), 0);
});

test('waits for an answer to the pending prompt', t => {
  const {emit, exchange, stream, entries} = setup(t);
  emit(start);
  exchange('1');
  exchange('2');
  entries.push({type: 'message', message: {role: 'user', content: 'pending'}});

  emit(settled);

  assert.equal(stream.mock.callCount(), 0);
});

test('skips ephemeral sessions', t => {
  const {emit, exchange, state, stream} = setup(t);
  state.file = false;
  emit(start);
  exchange('1');
  exchange('2');

  emit(settled);

  assert.equal(stream.mock.callCount(), 0);
});

for (const [label, title] of [
  ['an empty title', ''],
  ['the existing title', 'Existing'],
  ['an oversized title', 'x'.repeat(101)],
  ['a failed request', null],
] as const) {
  test(`does not save ${label}`, async t => {
    const {emit, stream, state, exchange, entries, notify} = setup(t);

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
    assert.equal(stream.mock.callCount(), 1);
    assert.equal(state.name, title === 'Existing' ? title : undefined);
    assert.equal(notify.mock.callCount(), 0);
    assert.ok(!entries.some(entry => 'type' in entry && entry.type === 'session_info'));

    assert.ok(
      !entries.some(
        entry =>
          'data' in entry &&
          entry.data &&
          typeof entry.data === 'object' &&
          'autoName' in entry.data,
      ),
    );
  });
}
