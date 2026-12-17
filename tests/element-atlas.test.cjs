'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

class TFile {
  constructor(path, content) { this.path = path; this.content = content; }
}
class MarkdownView {}
const notices = [];
const obsidian = {
  TFile,
  MarkdownView,
  ItemView: class { constructor(leaf) { this.leaf = leaf; } },
  Modal: class {},
  Notice: class { constructor(msg) { notices.push(msg); } },
  Plugin: class { constructor(app, manifest) { this.app = app; this.manifest = manifest; } },
  PluginSettingTab: class {},
  Setting: class {},
  normalizePath: p => String(p || '').replace(/^\/+|\/+$/g, ''),
  getLanguage: () => 'en',
  setIcon: () => {},
};

const source = readFileSync(join(__dirname, '..', 'main.js'), 'utf8');
const PluginClass = vm.runInNewContext(source + '\nmodule.exports', {
  module: { exports: {} },
  require(name) {
    assert.equal(name, 'obsidian');
    return obsidian;
  },
  console,
});

const {
  MESSAGES,
  SUPPORTED_LOCALES,
  ELEMENTS,
  ELEMENT_BY_Z,
  QUIZ_DEFAULT_COUNT,
  QUIZ_CHOICE_COUNT,
  getQuizPool,
  buildQuizChoices,
  QuizSession,
  computeElectronData,
  parseChemicalFormula,
  getPhaseAtTemp,
  PeriodicTableBoard,
  DEFAULT_SETTINGS,
} = PluginClass._internal;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('release metadata and all five message dictionaries stay aligned', () => {
  const manifest = require('../manifest.json');
  const versions = require('../versions.json');
  assert.equal(versions[manifest.version], manifest.minAppVersion);
  assert.equal(manifest.isDesktopOnly, false);
  assert.ok(manifest.description.endsWith('.'));
  assert.ok(!/obsidian|plugin/i.test(manifest.description));
  assert.deepEqual(Object.keys(MESSAGES).sort(), ['de', 'en', 'ja', 'ru', 'zh']);
  for (const locale of SUPPORTED_LOCALES) {
    const dict = MESSAGES[locale];
    assert.deepEqual(Object.keys(dict).sort(), Object.keys(MESSAGES.en).sort(), locale);
    for (const key of Object.keys(MESSAGES.en)) {
      assert.equal(typeof dict[key], typeof MESSAGES.en[key], `${locale}.${key}`);
      assert.ok(dict[key], `${locale}.${key}`);
    }
  }
});

test('all 118 elements have valid shells, 5-language names, and core chemistry functions work', () => {
  assert.equal(ELEMENTS.length, 118);
  for (const el of ELEMENTS) {
    const sum = el.shells.reduce((acc, n) => acc + n, 0);
    assert.equal(sum, el.z, `shells sum for ${el.symbol}`);
    for (const loc of SUPPORTED_LOCALES) {
      assert.ok(typeof el.names[loc] === 'string' && el.names[loc].length > 0, `${el.symbol}.${loc}`);
    }
  }
  assert.equal(computeElectronData(29).configShort, '[Ar] 3d¹⁰ 4s¹');
  assert.equal(computeElectronData(24).configShort, '[Ar] 3d⁵ 4s¹');
  assert.equal(computeElectronData(103).configShort, '[Rn] 5f¹⁴ 7s² 7p¹');
  const h2o = parseChemicalFormula('H2O');
  assert.equal(h2o.ok, true);
  assert.ok(Math.abs(h2o.totalMass - 18.015) < 0.01);
  assert.equal(getPhaseAtTemp(ELEMENT_BY_Z.get(80), 298.15), 'liquid'); // Hg
});

test('quiz generates unique elements, unique 4 choices from scope, and shuffles choice order', () => {
  for (const scope of ['top20', 'all118']) {
    const pool = getQuizPool(scope);
    const maxZ = scope === 'top20' ? 20 : 118;
    assert.equal(pool.length, maxZ);

    const targetPositions = new Set();
    for (let seed = 1; seed <= 25; seed += 1) {
      const session = new QuizSession(scope, QUIZ_DEFAULT_COUNT, mulberry32(seed));
      assert.equal(session.startInitial(), true);
      assert.equal(session.questions.length, 5);

      const seenTargets = new Set();
      for (const q of session.questions) {
        assert.ok(q.targetZ >= 1 && q.targetZ <= maxZ);
        assert.ok(!seenTargets.has(q.targetZ), 'no duplicate targets in a round');
        seenTargets.add(q.targetZ);

        assert.equal(q.choiceZs.length, QUIZ_CHOICE_COUNT);
        assert.equal(new Set(q.choiceZs).size, QUIZ_CHOICE_COUNT, 'no duplicate choices');
        assert.ok(q.choiceZs.includes(q.targetZ), 'choices always contain target');
        for (const cz of q.choiceZs) {
          assert.ok(cz >= 1 && cz <= maxZ, 'all choices belong to scope');
        }
        targetPositions.add(q.choiceZs.indexOf(q.targetZ));
      }
    }
    assert.equal(targetPositions.size, 4, `target appears in all 4 positions for ${scope}`);
  }
});

test('all-correct (5/5) quiz finishes cleanly and does not offer retry', () => {
  const session = new QuizSession('top20', 5, mulberry32(101));
  session.startInitial();
  for (let i = 0; i < 5; i += 1) {
    const q = session.getCurrentQuestion();
    const res = session.submitAnswer(q.targetZ);
    assert.equal(res.correct, true);
    assert.equal(session.nextQuestion(), true);
  }
  assert.equal(session.phase, 'summary');
  assert.equal(session.initialResult.total, 5);
  assert.equal(session.initialResult.correct, 5);
  assert.equal(session.initialResult.missedZs.length, 0);
  assert.equal(session.canRetry(), false);
  assert.equal(session.startRetry(), false);
});

test('all-wrong (0/5) quiz records all 5 as missed and retries only those 5', () => {
  const session = new QuizSession('top20', 5, mulberry32(202));
  session.startInitial();
  const initialTargets = session.questions.map(q => q.targetZ);
  for (let i = 0; i < 5; i += 1) {
    const q = session.getCurrentQuestion();
    const wrongZ = q.choiceZs.find(z => z !== q.targetZ);
    const res = session.submitAnswer(wrongZ);
    assert.equal(res.correct, false);
    assert.equal(session.nextQuestion(), true);
  }
  assert.equal(session.phase, 'summary');
  assert.equal(session.initialResult.correct, 0);
  assert.deepEqual(Array.from(session.initialResult.missedZs), Array.from(initialTargets));
  assert.equal(session.canRetry(), true);

  assert.equal(session.startRetry(), true);
  assert.equal(session.questions.length, 5);
  assert.deepEqual(
    Array.from(session.questions, q => q.targetZ).sort((a, b) => a - b),
    Array.from(initialTargets).sort((a, b) => a - b),
  );
});

test('single mistake (4/5) retries only 1 element with 3 distractors from original scope and preserves initial score', () => {
  for (const scope of ['top20', 'all118']) {
    const maxZ = scope === 'top20' ? 20 : 118;
    const session = new QuizSession(scope, 5, mulberry32(303));
    session.startInitial([11, 1, 6, 8, 12]); // Na first

    // Miss Na (pick a wrong choice), answer the other 4 correctly
    const q0 = session.getCurrentQuestion();
    assert.equal(q0.targetZ, 11);
    const wrongForNa = q0.choiceZs.find(z => z !== 11);
    assert.equal(session.submitAnswer(wrongForNa).correct, false);
    session.nextQuestion();

    for (let i = 1; i < 5; i += 1) {
      const q = session.getCurrentQuestion();
      assert.equal(session.submitAnswer(q.targetZ).correct, true);
      session.nextQuestion();
    }

    assert.equal(session.phase, 'summary');
    assert.equal(session.initialResult.correct, 4);
    assert.deepEqual(Array.from(session.initialResult.missedZs), [11]);
    assert.equal(session.canRetry(), true);

    // Retry the 1 missed element — choices must still have 4 unique elements from original scope!
    assert.equal(session.startRetry(), true);
    assert.equal(session.questions.length, 1);
    const rq = session.getCurrentQuestion();
    assert.equal(rq.targetZ, 11);
    assert.equal(rq.choiceZs.length, 4);
    assert.equal(new Set(rq.choiceZs).size, 4);
    assert.ok(rq.choiceZs.includes(11));
    for (const cz of rq.choiceZs) {
      assert.ok(cz >= 1 && cz <= maxZ);
    }

    // Solve retry correctly: initial score must remain 4/5 while retry result is 1/1
    assert.equal(session.submitAnswer(11).correct, true);
    assert.equal(session.nextQuestion(), true);
    assert.equal(session.phase, 'summary');
    assert.equal(session.initialResult.correct, 4);
    assert.equal(session.initialResult.total, 5);
    assert.equal(session.retryResults.length, 1);
    assert.equal(session.retryResults[0].attempt, 1);
    assert.equal(session.retryResults[0].correct, 1);
    assert.equal(session.retryResults[0].total, 1);
    assert.equal(session.canRetry(), false);
  }
});

test('spam clicks (double submit / premature next) are safely ignored', () => {
  const session = new QuizSession('top20', 5, mulberry32(404));
  session.startInitial();

  // Premature next before answering does nothing
  assert.equal(session.nextQuestion(), false);
  assert.equal(session.index, 0);
  assert.equal(session.phase, 'question');

  const q0 = session.getCurrentQuestion();
  const wrongZ = q0.choiceZs.find(z => z !== q0.targetZ);
  const first = session.submitAnswer(wrongZ);
  assert.equal(first.correct, false);

  // Rapid second click with correct answer cannot overwrite first answer or duplicate count
  assert.equal(session.submitAnswer(q0.targetZ), null);
  assert.equal(session.roundAnswers.length, 1);
  assert.equal(session.lastAnswer.chosenZ, wrongZ);

  // Advancing once moves to question 2; immediate rapid second nextQuestion() cannot skip question 2
  assert.equal(session.nextQuestion(), true);
  assert.equal(session.index, 1);
  assert.equal(session.phase, 'question');
  assert.equal(session.nextQuestion(), false);
  assert.equal(session.index, 1);
});

test('mid-quiz exit prompts discard and never writes vault notes or settings', async () => {
  const createdFiles = [];
  let savedSettings = 0;
  const fakeApp = {
    vault: {
      getFileByPath: () => null,
      getFolderByPath: () => ({}),
      createFolder: async () => {},
      create: async (path, content) => {
        const f = new TFile(path, content);
        createdFiles.push(f);
        return f;
      },
    },
    workspace: {
      getLeaf: () => ({ openFile: async () => {} }),
    },
  };
  const plugin = new PluginClass(fakeApp, { id: 'element-atlas' });
  plugin.settings = { ...DEFAULT_SETTINGS };
  plugin.saveData = async () => { savedSettings += 1; };

  const board = new PeriodicTableBoard({}, plugin, { startPractice: true });
  board.render = () => {};

  assert.equal(board.state.quiz.isInProgress(), false);
  board.state.quiz.startInitial([11, 7, 10, 12, 6]);
  assert.equal(board.state.quiz.isInProgress(), true);

  // Requesting exit mid-quiz asks confirmation instead of leaving immediately
  board.requestExitPractice();
  assert.equal(board.state.practiceOpen, true);
  assert.equal(board.state.quiz.confirmDiscard, true);

  // Confirming discard clears session cleanly without touching vault or settings
  notices.length = 0;
  board.discardAndExitPractice();
  assert.equal(board.state.practiceOpen, false);
  assert.equal(board.state.quiz, null);
  assert.equal(notices.length, 1);
  assert.equal(createdFiles.length, 0);
  assert.equal(savedSettings, 0);

  // Inspecting an element from quiz results opens details without auto-creating any note
  board.inspectElementFromQuiz(11);
  assert.equal(board.state.selectedZ, 11);
  assert.equal(board.state.practiceOpen, false);
  assert.equal(createdFiles.length, 0);

  // Explicit user action creates element note only when invoked
  await plugin.openOrCreateElementNote(ELEMENT_BY_Z.get(11));
  assert.equal(createdFiles.length, 1);
  assert.equal(createdFiles[0].path, 'Elements/11 - Na (Sodium).md');
});

test('Sodium vs Nitrogen explanation formats accurately across all 5 languages', () => {
  const n = ELEMENT_BY_Z.get(7);
  const na = ELEMENT_BY_Z.get(11);
  assert.equal(
    MESSAGES.ja.quizExplainWrong(n.symbol, n.names.ja, n.z, na.names.ja, na.symbol, na.z),
    'Nは窒素（原子番号7）。ナトリウムはNa（原子番号11）です。',
  );
  for (const loc of SUPPORTED_LOCALES) {
    const text = MESSAGES[loc].quizExplainWrong(n.symbol, n.names[loc], n.z, na.names[loc], na.symbol, na.z);
    assert.ok(text.includes('N') && text.includes('Na') && text.includes('7') && text.includes('11'), loc);
    assert.ok(text.includes(n.names[loc]) && text.includes(na.names[loc]), loc);
  }
  const choicesForNa = buildQuizChoices(na, getQuizPool('top20'), mulberry32(1));
  assert.equal(choicesForNa.length, 4);
  assert.ok(choicesForNa.includes(11));
});
