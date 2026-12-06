// @ts-check
// tools/gate.mjs（guidelines §7.3・§10、T1_spec AC-T1a-07・13）。試合のファイルが変わったかの判定と、git の出力を
// 集める関数（git の実行を差し替えた形と、一時フォルダに作った本物のリポジトリの両方）、引数、段の表を確かめる。
// 本物の git は、利用者の設定（フック・署名など）に左右されないように、空の全体設定とシステム設定なしで動かす。

import { after, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  E2E_SMOKE_PROJECTS,
  E2E_SMOKE_SPECS,
  FIGHT_FILES,
  SIM_STAGE,
  SKIPPABLE_STAGES,
  STAGE_LABELS,
  UsageError,
  collectChangedPaths,
  decideTestTier,
  formatDuration,
  formatStageTable,
  isFightPath,
  parseGateArgs,
} from '../../tools/gate.mjs';

/**
 * 決まった答えを返す偽の git（呼ばれた引数を記録する）。
 * @param {Record<string, {status: number | null, stdout?: string, stderr?: string}>} answers
 *   'rev-parse'・'diff'・'ls-files' ごと
 */
function fakeGit(answers) {
  /** @type {{args: string[], cwd: string}[]} */
  const calls = [];
  /** @type {import('../../tools/gate.mjs').RunGit} */
  const runGit = (args, cwd) => {
    calls.push({ args, cwd });
    const a = answers[args[0]];
    if (!a) throw new Error(`想定していない git の呼び出し: ${args.join(' ')}`);
    return { status: a.status, stdout: a.stdout ?? '', stderr: a.stderr ?? '' };
  };
  return { runGit, calls };
}

describe('gate: 試合のファイルの判定（guidelines §7.3）', () => {
  test('isFightPath: src/core/fight/** と一覧の 8 ファイルは試合のファイル（"\\" 区切りと "./" 付きも）', () => {
    assert.deepEqual(FIGHT_FILES, [
      'src/core/rng.js',
      'src/core/hash.js',
      'src/core/seeds.js',
      'src/core/math.js',
      'src/config/fight.js',
      'src/data/styles.js',
      'src/data/tactics.js',
      'src/data/choices.js',
    ]);
    for (const p of [
      'src/core/fight/x.js',
      'src\\core\\fight\\engine.js',
      './src/core/rng.js',
      'src/data/choices.js',
    ]) {
      assert.equal(isFightPath(p), true, p);
    }
  });

  test('isFightPath: 似ているが違うもの（core/text.js・fight の外の core・test の fight）は試合のファイルでない', () => {
    for (const p of [
      'src/core/text.js',
      'src/core/fighter.js',
      'src/core/career/fight.js',
      'test/unit/fight.engine.test.js',
      'src/config/fight.json',
    ]) {
      assert.equal(isFightPath(p), false, p);
    }
  });

  test('decideTestTier: 追跡していない src/core/fight/x.js だけでも full', () => {
    const r = decideTestTier({ ok: true, paths: ['src/core/fight/x.js'] });
    assert.deepEqual(r, {
      tier: 'full',
      reason: '試合のファイルが変わった: src/core/fight/x.js',
      fightPaths: ['src/core/fight/x.js'],
    });
  });

  test('decideTestTier: git が失敗したら full に倒し、理由を出す', () => {
    assert.deepEqual(decideTestTier({ ok: false, reason: 'git が使えない' }), {
      tier: 'full',
      reason: 'full に倒した: git が使えない',
      fightPaths: [],
    });
  });

  test('decideTestTier: 試合の外のファイルだけなら quick、空でも quick', () => {
    const quick = { tier: 'quick', reason: '試合のファイルの変更なし', fightPaths: [] };
    const nonFight = ['src/app/boot.js', 'docs/dev_log.md', 'tools/build.mjs'];
    assert.deepEqual(decideTestTier({ ok: true, paths: nonFight }), quick);
    assert.deepEqual(decideTestTier({ ok: true, paths: [] }), quick);
  });

  test('decideTestTier: 試合のファイルが 6 つ以上なら 5 つまで並べて「ほか n 件」', () => {
    const paths = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((n) => `src/core/fight/${n}.js`);
    const r = decideTestTier({ ok: true, paths });
    assert.equal(
      r.reason,
      '試合のファイルが変わった: src/core/fight/a.js・src/core/fight/b.js・src/core/fight/c.js・' +
        'src/core/fight/d.js・src/core/fight/e.js ほか 2 件',
    );
    assert.equal(r.fightPaths.length, 7);
  });
});

describe('gate: 変わったファイルを集める（git の実行を差し替える）', () => {
  /** rev-parse の 3 つの答え（--is-inside-work-tree・--show-toplevel・--show-prefix の順の 3 行）。 */
  const revParse = (/** @type {string} */ inside, /** @type {string} */ top, /** @type {string} */ prefix) =>
    ({ status: 0, stdout: `${inside}\n${top}\n${prefix}\n` });

  test('diff（ステージ済み・未ステージ）と ls-files（追跡していない新しいファイル）を合わせ、重ねずに並べる。どちらもリポジトリの根で -z で呼ぶ', () => {
    const { runGit, calls } = fakeGit({
      'rev-parse': revParse('true', '/repo', ''),
      diff: { status: 0, stdout: 'src/core/rng.js\0src/app/boot.js\0' },
      'ls-files': { status: 0, stdout: 'src/core/fight/x.js\0src/app/boot.js\0' },
    });
    const r = collectChangedPaths({ projectRoot: '/repo', runGit });
    assert.deepEqual(r, { ok: true, paths: ['src/app/boot.js', 'src/core/fight/x.js', 'src/core/rng.js'] });
    assert.deepEqual(
      calls.map((c) => [c.args.join(' '), c.cwd]),
      [
        ['rev-parse --is-inside-work-tree --show-toplevel --show-prefix', '/repo'],
        ['diff --name-only --no-renames -z HEAD', '/repo'],
        ['ls-files --others --exclude-standard -z', '/repo'],
      ],
    );
  });

  test('-z の出力なので、日本語や空白を含む名前も引用符なしでそのまま読む。CRLF の答えも読む', () => {
    const { runGit } = fakeGit({
      'rev-parse': { status: 0, stdout: 'true\r\n/repo\r\n\r\n' },
      diff: { status: 0, stdout: 'src/core/fight/試合 の 式.js\0' },
      'ls-files': { status: 0, stdout: '' },
    });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/repo', runGit }), {
      ok: true,
      paths: ['src/core/fight/試合 の 式.js'],
    });
  });

  test('git の根がプロジェクトより上なら、git の答えた接頭辞（--show-prefix）でプロジェクトの外を捨てて外す', () => {
    const { runGit } = fakeGit({
      'rev-parse': revParse('true', '/work', 'game/'),
      diff: { status: 0, stdout: 'game/src/core/rng.js\0other/src/core/fight/y.js\0' },
      'ls-files': { status: 0, stdout: 'game/src/core/fight/x.js\0' },
    });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/work/game', runGit }), {
      ok: true,
      paths: ['src/core/fight/x.js', 'src/core/rng.js'],
    });
  });

  test('接頭辞は打った根の綴りではなく git の答えで外す（根を C:\\outer\\GAME と打っても game/ の変更で full。DET-01）', () => {
    const { runGit } = fakeGit({
      'rev-parse': revParse('true', 'C:/outer', 'game/'),
      diff: { status: 0, stdout: 'game/src/core/fight/x.js\0' },
      'ls-files': { status: 0, stdout: '' },
    });
    const collected = collectChangedPaths({ projectRoot: 'C:\\outer\\GAME', runGit });
    assert.deepEqual(collected, { ok: true, paths: ['src/core/fight/x.js'] });
    assert.equal(decideTestTier(collected).tier, 'full');
  });

  test('git が作業ツリーの外と答えたら（--is-inside-work-tree が false）、試合のファイルがあっても ok: false で full（TL-01・DEF-001）', () => {
    const { runGit, calls } = fakeGit({
      'rev-parse': revParse('false', '/b', ''),
      diff: { status: 0, stdout: 'src/core/fight/x.js\0' },
      'ls-files': { status: 0, stdout: '' },
    });
    const collected = collectChangedPaths({ projectRoot: '/a/game', runGit });
    assert.deepEqual(collected, {
      ok: false,
      reason: 'プロジェクトの根が git の作業ツリーの外（git の根 /b。外の GIT_DIR・GIT_WORK_TREE は無いか）',
    });
    const tier = decideTestTier(collected);
    assert.equal(tier.tier, 'full');
    assert.match(tier.reason, /^full に倒した: プロジェクトの根が git の作業ツリーの外/);
    assert.equal(calls.length, 1);
  });

  test('根の下の「..x」のような名前のフォルダは外と取り違えない（接頭辞を外して拾う）', () => {
    const { runGit } = fakeGit({
      'rev-parse': revParse('true', '/work', '..game/'),
      diff: { status: 0, stdout: '..game/src/core/rng.js\0' },
      'ls-files': { status: 0, stdout: '' },
    });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/work/..game', runGit }), {
      ok: true,
      paths: ['src/core/rng.js'],
    });
  });

  test('rev-parse が失敗（リポジトリの中でない・git が無い）か、答えの行が足りないなら ok: false と理由', () => {
    const { runGit, calls } = fakeGit({ 'rev-parse': { status: 128, stderr: 'fatal: not a git repository\n' } });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/x', runGit }), {
      ok: false,
      reason: 'git が使えないか、リポジトリの中でない（fatal: not a git repository）',
    });
    assert.equal(calls.length, 1);
    const missing = fakeGit({ 'rev-parse': { status: null, stderr: '' } });
    const reasonOf = (/** @type {import('../../tools/gate.mjs').RunGit} */ runGit) => collectChangedPaths({ projectRoot: '/x', runGit });
    assert.deepEqual(reasonOf(missing.runGit), { ok: false, reason: 'git が使えないか、リポジトリの中でない（終了コード null）' });
    const short = fakeGit({ 'rev-parse': { status: 0, stdout: 'true\n' } });
    const shortReason = 'git が使えないか、リポジトリの中でない（rev-parse の答えに git の根が無い）';
    assert.deepEqual(reasonOf(short.runGit), { ok: false, reason: shortReason });
  });

  test('HEAD が無い（diff HEAD が失敗）なら ok: false と理由', () => {
    const { runGit } = fakeGit({
      'rev-parse': revParse('true', '/repo', ''),
      diff: { status: 128, stderr: "fatal: ambiguous argument 'HEAD'\nUse '--' to separate" },
    });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/repo', runGit }), {
      ok: false,
      reason: "git diff HEAD が失敗した（HEAD が無い・壊れている。fatal: ambiguous argument 'HEAD'）",
    });
  });

  test('ls-files が失敗したら ok: false と理由', () => {
    const { runGit } = fakeGit({
      'rev-parse': revParse('true', '/repo', ''),
      diff: { status: 0, stdout: '' },
      'ls-files': { status: 1, stderr: '' },
    });
    assert.deepEqual(collectChangedPaths({ projectRoot: '/repo', runGit }), {
      ok: false,
      reason: 'git ls-files が失敗した（終了コード 1）',
    });
  });
});

/**
 * 外のリポジトリを指す git の環境変数（`git rev-parse --local-env-vars` の一覧。git 2.x）。テストの git から必ず外す。
 * GIT_CONFIG_KEY_n・GIT_CONFIG_VALUE_n（GIT_CONFIG_COUNT と組で設定を足す）も外す。git の版で一覧が増えても漏れない
 * ように、実際に外すのは、この一覧と、その環境の git が出す一覧（runtimeGitLocalEnvVars）の和。
 */
const GIT_LOCAL_ENV_VARS = Object.freeze([
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_CONFIG',
  'GIT_CONFIG_PARAMETERS',
  'GIT_CONFIG_COUNT',
  'GIT_OBJECT_DIRECTORY',
  'GIT_DIR',
  'GIT_WORK_TREE',
  'GIT_IMPLICIT_WORK_TREE',
  'GIT_GRAFT_FILE',
  'GIT_INDEX_FILE',
  'GIT_NO_REPLACE_OBJECTS',
  'GIT_REPLACE_REF_BASE',
  'GIT_PREFIX',
  'GIT_SHALLOW_FILE',
  'GIT_COMMON_DIR',
]);

/**
 * テストの git の環境を作る。外の git の変数（フックの中で npm test を回したときの GIT_DIR・GIT_INDEX_FILE など）を外し、
 * 利用者の設定（全体・システム）に左右されず、ceiling より上のリポジトリを探さないようにする（SPEC-02）。
 * @param {Record<string, string | undefined>} baseEnv 元の環境（ふつうは process.env）
 * @param {{ceiling: string, globalConfig: string, extraNames?: readonly string[]}} options
 *   extraNames はその環境の git が出す一覧（固定の一覧に足して外す）
 * @returns {Record<string, string | undefined>}
 */
function isolatedGitEnv(baseEnv, { ceiling, globalConfig, extraNames = [] }) {
  /** @type {Record<string, string | undefined>} */
  const env = {};
  for (const [key, value] of Object.entries(baseEnv)) {
    const upper = key.toUpperCase(); // Windows の環境変数は大文字小文字を区別しない
    const isLocal = GIT_LOCAL_ENV_VARS.includes(upper) || extraNames.includes(upper);
    if (isLocal || /^GIT_CONFIG_(?:KEY|VALUE)_\d+$/.test(upper)) continue;
    env[key] = value;
  }
  return {
    ...env,
    GIT_CONFIG_GLOBAL: globalConfig,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_CEILING_DIRECTORIES: ceiling,
    GIT_AUTHOR_NAME: 'test',
    GIT_AUTHOR_EMAIL: 'test@example.invalid',
    GIT_COMMITTER_NAME: 'test',
    GIT_COMMITTER_EMAIL: 'test@example.invalid',
  };
}

describe('gate: 一時フォルダの本物の git リポジトリ', () => {
  const base = mkdtempSync(path.join(os.tmpdir(), 'ringline-gate-test-'));
  after(() => rmSync(base, { recursive: true, force: true }));
  const emptyConfig = path.join(base, 'empty.gitconfig');
  writeFileSync(emptyConfig, '');
  const hasGit = spawnSync('git', ['--version'], { encoding: 'utf8' }).status === 0;
  /** その環境の git が出す、外のリポジトリを指す変数の一覧（大文字。git が無ければ空）。 */
  const runtimeGitLocalEnvVars = hasGit
    ? spawnSync('git', ['rev-parse', '--local-env-vars'], { cwd: base, encoding: 'utf8', windowsHide: true })
        .stdout.split(/\r?\n/)
        .filter(Boolean)
        .map((name) => name.toUpperCase())
    : [];
  const isolation = { ceiling: base, globalConfig: emptyConfig, extraNames: runtimeGitLocalEnvVars };
  /** 利用者の設定・外のリポジトリに左右されない環境。base より上のリポジトリを探さない。 */
  const gitEnv = isolatedGitEnv(process.env, isolation);
  // 守り: 外のリポジトリを指す変数が残っていたら、ここで止める（一時フォルダのつもりの commit が外に効かないように）
  for (const key of Object.keys(gitEnv)) {
    const upper = key.toUpperCase();
    const isLocal = GIT_LOCAL_ENV_VARS.includes(upper) || runtimeGitLocalEnvVars.includes(upper);
    assert.ok(!isLocal, `外の git の変数が残っている: ${key}`);
  }
  /**
   * 環境を選んで git を動かす。
   * @param {Record<string, string | undefined>} env
   * @returns {import('../../tools/gate.mjs').RunGit}
   */
  const gitWith = (env) => (args, cwd) => {
    const r = spawnSync('git', args, { cwd, env, encoding: 'utf8', windowsHide: true });
    return {
      status: r.error ? null : r.status,
      stdout: r.stdout ?? '',
      stderr: r.error ? String(r.error) : (r.stderr ?? ''),
    };
  };
  const runGit = gitWith(gitEnv);
  /** @param {string} cwd @param {string[]} args */
  const git = (cwd, args) => {
    const r = runGit(args, cwd);
    assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    return r.stdout;
  };

  test('外の GIT_DIR・GIT_INDEX_FILE・GIT_WORK_TREE があっても、外のリポジトリに効かない（SPEC-02）', { skip: !hasGit && 'git が無い' }, () => {
    const outer = path.join(base, 'outer');
    put(path.join(outer, 'mine.txt'), 'mine\n');
    git(outer, ['init', '-q']);
    git(outer, ['add', 'mine.txt']);
    git(outer, ['commit', '-q', '-m', 'outer: mine']);
    put(path.join(outer, 'staged.txt'), 's\n');
    git(outer, ['add', 'staged.txt']);
    const outerGitDir = path.join(outer, '.git');
    const polluted = {
      ...process.env,
      GIT_DIR: outerGitDir,
      GIT_INDEX_FILE: path.join(outerGitDir, 'index'),
      GIT_WORK_TREE: outer,
      git_object_directory: path.join(outerGitDir, 'objects'),
    };
    const inner = path.join(base, 'inner');
    put(path.join(inner, 'src', 'app', 'boot.js'), 'a\n');
    const innerGit = gitWith(isolatedGitEnv(polluted, isolation));
    for (const args of [['init', '-q'], ['add', '-A'], ['commit', '-q', '-m', 'test init']]) {
      const r = innerGit(args, inner);
      assert.equal(r.status, 0, `git ${args.join(' ')}: ${r.stderr}`);
    }
    assert.deepEqual(git(outer, ['log', '--format=%s']).trim().split('\n'), ['outer: mine']);
    assert.equal(git(outer, ['status', '--short']).replace(/\r\n/g, '\n'), 'A  staged.txt\n');
    assert.deepEqual(git(inner, ['log', '--format=%s']).trim().split('\n'), ['test init']);
  });

  test('この環境の git rev-parse --local-env-vars の変数を全部設定しても、テストの git の環境には 1 つも残らない', {
    skip: !hasGit && 'git が無い',
  }, () => {
    assert.ok(runtimeGitLocalEnvVars.length > 0);
    /** @type {Record<string, string>} */
    const polluted = { PATH: process.env.PATH ?? '' };
    for (const name of [...runtimeGitLocalEnvVars, ...GIT_LOCAL_ENV_VARS, 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0']) {
      polluted[name] = 'x';
    }
    const env = isolatedGitEnv(polluted, isolation);
    const left = Object.keys(env).filter((k) => polluted[k] === 'x' && env[k] === 'x');
    assert.deepEqual(left, []);
  });
  /** @param {string} file @param {string} text */
  const put = (file, text) => {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  };

  test('コミットの後に、追跡していない src/core/fight/x.js（日本語の名前も）を足すと full', { skip: !hasGit && 'git が無い' }, () => {
    const repo = path.join(base, 'repo');
    put(path.join(repo, 'src', 'app', 'boot.js'), 'a\n');
    git(repo, ['init', '-q']);
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '-m', 'init']);
    assert.deepEqual(decideTestTier(collectChangedPaths({ projectRoot: repo, runGit })).tier, 'quick');
    put(path.join(repo, 'src', 'core', 'fight', 'x.js'), 'x\n');
    put(path.join(repo, 'src', 'core', 'fight', '試合.js'), 'y\n');
    const collected = collectChangedPaths({ projectRoot: repo, runGit });
    assert.deepEqual(collected, { ok: true, paths: ['src/core/fight/x.js', 'src/core/fight/試合.js'] });
    assert.equal(decideTestTier(collected).tier, 'full');
  });

  test('追跡しているファイルの未ステージ・ステージ済みの変更も拾う。試合の外だけなら quick', { skip: !hasGit && 'git が無い' }, () => {
    const repo = path.join(base, 'repo2');
    put(path.join(repo, 'src', 'core', 'rng.js'), 'a\n');
    put(path.join(repo, 'src', 'app', 'boot.js'), 'a\n');
    git(repo, ['init', '-q']);
    git(repo, ['add', '-A']);
    git(repo, ['commit', '-q', '-m', 'init']);
    put(path.join(repo, 'src', 'app', 'boot.js'), 'b\n');
    assert.deepEqual(collectChangedPaths({ projectRoot: repo, runGit }), { ok: true, paths: ['src/app/boot.js'] });
    put(path.join(repo, 'src', 'core', 'rng.js'), 'b\n');
    git(repo, ['add', 'src/core/rng.js']);
    const collected = collectChangedPaths({ projectRoot: repo, runGit });
    assert.deepEqual(collected, { ok: true, paths: ['src/app/boot.js', 'src/core/rng.js'] });
    assert.equal(decideTestTier(collected).tier, 'full');
  });

  test('外のリポジトリを GIT_DIR・GIT_WORK_TREE で指したまま、別の場所で集めると full（TL-01・DEF-001）', { skip: !hasGit && 'git が無い' }, () => {
    const outer = path.join(base, 'tl01-outer');
    put(path.join(outer, 'a.txt'), 'a\n');
    git(outer, ['init', '-q']);
    git(outer, ['add', 'a.txt']);
    git(outer, ['commit', '-q', '-m', 'outer']);
    const project = path.join(base, 'tl01-project');
    put(path.join(project, 'src', 'core', 'fight', 'y.js'), 'y\n');
    // 読むだけの git（rev-parse・diff・ls-files）に、外のリポジトリを指す 2 つの変数を渡す（ほかのリポジトリのフックの中の形）
    const pointed = gitWith({ ...gitEnv, GIT_DIR: path.join(outer, '.git'), GIT_WORK_TREE: outer });
    const collected = collectChangedPaths({ projectRoot: project, runGit: pointed });
    assert.equal(collected.ok, false, JSON.stringify(collected));
    assert.match(collected.ok ? '' : collected.reason, /^プロジェクトの根が git の作業ツリーの外/);
    assert.equal(decideTestTier(collected).tier, 'full');
    assert.deepEqual(git(outer, ['log', '--format=%s']).trim().split('\n'), ['outer']);
  });

  test('git の根の 1 つ上（P/sub を GIT_DIR・GIT_WORK_TREE で指し、根は P）も作業ツリーの外として full（BREAK-10）', { skip: !hasGit && 'git が無い' }, () => {
    const project = path.join(base, 'b10-project');
    const sub = path.join(project, 'sub');
    put(path.join(sub, 'a.txt'), 'a\n');
    git(sub, ['init', '-q']);
    git(sub, ['add', 'a.txt']);
    git(sub, ['commit', '-q', '-m', 'sub']);
    put(path.join(project, 'src', 'core', 'fight', 'y.js'), 'y\n');
    const pointed = gitWith({ ...gitEnv, GIT_DIR: path.join(sub, '.git'), GIT_WORK_TREE: sub });
    const collected = collectChangedPaths({ projectRoot: project, runGit: pointed });
    assert.equal(collected.ok, false, JSON.stringify(collected));
    assert.equal(decideTestTier(collected).tier, 'full');
  });

  test('git の根の下のサブフォルダ（日本語と空白の名前も）のプロジェクトは、接頭辞を外して拾う', { skip: !hasGit && 'git が無い' }, () => {
    const mono = path.join(base, 'mono-ja');
    const game = path.join(mono, 'ゲーム 本体');
    put(path.join(game, 'src', 'app', 'boot.js'), 'a\n');
    put(path.join(mono, 'other', 'src', 'core', 'fight', 'z.js'), 'z\n');
    git(mono, ['init', '-q']);
    git(mono, ['add', '-A']);
    git(mono, ['commit', '-q', '-m', 'init']);
    put(path.join(game, 'src', 'core', 'fight', 'x.js'), 'x\n');
    put(path.join(mono, 'other', 'src', 'core', 'fight', 'w.js'), 'w\n');
    assert.deepEqual(collectChangedPaths({ projectRoot: game, runGit }), { ok: true, paths: ['src/core/fight/x.js'] });
  });

  test('根を大文字小文字の違う綴りで打っても、サブフォルダの試合のファイルを拾って full（Windows。DET-01）', {
    skip: (!hasGit && 'git が無い') || (process.platform !== 'win32' && '大文字小文字を区別しない Windows だけ'),
  }, () => {
    const mono = path.join(base, 'mono-case');
    put(path.join(mono, 'game', 'src', 'app', 'boot.js'), 'a\n');
    git(mono, ['init', '-q']);
    git(mono, ['add', '-A']);
    git(mono, ['commit', '-q', '-m', 'init']);
    put(path.join(mono, 'game', 'src', 'core', 'fight', 'x.js'), 'x\n');
    for (const spelled of [path.join(mono, 'GAME'), path.join(mono.toUpperCase(), 'Game')]) {
      const collected = collectChangedPaths({ projectRoot: spelled, runGit });
      assert.deepEqual(collected, { ok: true, paths: ['src/core/fight/x.js'] }, spelled);
      assert.equal(decideTestTier(collected).tier, 'full', spelled);
    }
  });

  test('根をジャンクション・シンボリックリンクを経由して打っても拾う（TEMP がリンクの環境。DET-02）', { skip: !hasGit && 'git が無い' }, () => {
    const real = path.join(base, 'link-real');
    put(path.join(real, 'src', 'app', 'boot.js'), 'a\n');
    git(real, ['init', '-q']);
    git(real, ['add', '-A']);
    git(real, ['commit', '-q', '-m', 'init']);
    put(path.join(real, 'src', 'core', 'fight', 'x.js'), 'x\n');
    const link = path.join(base, 'link-via');
    symlinkSync(real, link, 'junction');
    try {
      assert.deepEqual(collectChangedPaths({ projectRoot: link, runGit }), { ok: true, paths: ['src/core/fight/x.js'] });
    } finally {
      unlinkSync(link); // リンクだけを外す（後片付けの再帰の削除にリンクをたどらせない）
    }
  });

  test('コミットが 1 つも無い（HEAD が無い）リポジトリと、リポジトリでないフォルダは full に倒す', { skip: !hasGit && 'git が無い' }, () => {
    const empty = path.join(base, 'empty');
    mkdirSync(empty);
    git(empty, ['init', '-q']);
    const noHead = decideTestTier(collectChangedPaths({ projectRoot: empty, runGit }));
    assert.equal(noHead.tier, 'full');
    assert.match(noHead.reason, /^full に倒した: git diff HEAD が失敗した/);
    const plain = path.join(base, 'plain');
    mkdirSync(plain);
    const notRepo = decideTestTier(collectChangedPaths({ projectRoot: plain, runGit }));
    assert.equal(notRepo.tier, 'full');
    assert.match(notRepo.reason, /^full に倒した: git が使えないか、リポジトリの中でない/);
  });
});

describe('gate: 引数と段の表', () => {
  test('段の名前: ① はソースの静的検査・tsc×3・dist の検査の 3 つを名前に出す（SPEC-05。期待は手で書く）', () => {
    assert.deepEqual({ ...STAGE_LABELS }, {
      lint: '① lint（静的検査・tsc×3・dist の検査）',
      unit: '② ユニット quick＋カバレッジ',
      sim: '③ sim smoke',
      e2e: '④ E2E スモーク',
    });
  });

  test('parseGateArgs: check だけなら飛ばす段なし', () => {
    assert.deepEqual(parseGateArgs(['check'], {}), { mode: 'check', skip: [], skipSource: '' });
  });

  test('parseGateArgs: --skip=e2e と CHECK_SKIP=e2e のどちらでも e2e を飛ばし、出どころを残す', () => {
    assert.deepEqual(parseGateArgs(['check', '--skip=e2e'], {}), {
      mode: 'check',
      skip: ['e2e'],
      skipSource: '--skip=e2e',
    });
    assert.deepEqual(parseGateArgs(['check'], { CHECK_SKIP: 'e2e' }), {
      mode: 'check',
      skip: ['e2e'],
      skipSource: 'CHECK_SKIP=e2e',
    });
    assert.deepEqual(parseGateArgs(['check', '--skip', 'e2e,sim', '--skip=e2e'], {}).skip, ['e2e', 'sim']);
  });

  test('parseGateArgs: 飛ばせるのは e2e と sim だけ。lint・unit は --skip でも CHECK_SKIP でも UsageError（AC-08）', () => {
    assert.deepEqual(SKIPPABLE_STAGES, ['sim', 'e2e']);
    for (const name of ['lint', 'unit', 'lint,unit,sim,e2e']) {
      assert.throws(() => parseGateArgs(['check', `--skip=${name}`], {}), UsageError, name);
      assert.throws(() => parseGateArgs(['check'], { CHECK_SKIP: name }), (e) => {
        assert.ok(e instanceof UsageError);
        assert.equal(e.code, 'usage');
        assert.match(e.message, /^飛ばせない段の名前: (lint|unit)（CHECK_SKIP=.*。飛ばせるのは sim・e2e だけ。lint・unit は飛ばせない）$/);
        return true;
      });
    }
  });

  test('parseGateArgs: 知らない段・知らない引数・知らないモード・モードなしは UsageError', () => {
    assert.throws(() => parseGateArgs(['check', '--skip=deploy'], {}), UsageError);
    assert.throws(() => parseGateArgs(['check'], { CHECK_SKIP: 'e2e,typo' }), UsageError);
    assert.throws(() => parseGateArgs(['check', '--fast'], {}), UsageError);
    assert.throws(() => parseGateArgs(['release'], {}), UsageError);
    assert.throws(() => parseGateArgs([], {}), UsageError);
  });

  test('parseGateArgs: verify・soak のモードを読む', () => {
    assert.equal(parseGateArgs(['verify'], {}).mode, 'verify');
    assert.equal(parseGateArgs(['soak'], {}).mode, 'soak');
  });

  test('formatDuration: ミリ秒を小数 1 桁の秒に、null は「—」', () => {
    assert.equal(formatDuration(0), '0.0 秒');
    assert.equal(formatDuration(12_345), '12.3 秒');
    assert.equal(formatDuration(null), '—');
  });

  test('formatStageTable: 飛ばした段は「省略」、所要時間は「—」。全部合格なら合計も合格で、5 分の内と出す', () => {
    const table = formatStageTable(
      [
        { label: '① lint', status: 'pass', durationMs: 10_000, note: '—' },
        { label: '③ sim smoke', status: 'skip', durationMs: null, note: SIM_STAGE.skipNote },
        { label: '④ E2E スモーク', status: 'skip', durationMs: null, note: '省略（--skip=e2e）' },
      ],
      299_999,
    );
    assert.equal(
      table,
      [
        '| 段 | 所要時間 | 合否 | 備考 |',
        '|---|---|---|---|',
        '| ① lint | 10.0 秒 | 合格 | — |',
        '| ③ sim smoke | — | 省略 | 省略（T2d で有効） |',
        '| ④ E2E スモーク | — | 省略 | 省略（--skip=e2e） |',
        '| 合計 | 300.0 秒 | 合格 | 目標 5 分・上限 7 分の内 |',
      ].join('\n'),
    );
  });

  test('formatStageTable: 1 段でも不合格なら合計も不合格。5 分を超えると「目標を超えた」、7 分を超えると「上限を超えた」', () => {
    const fail = [{ label: '②', status: /** @type {const} */ ('fail'), durationMs: 1, note: 'x' }];
    assert.ok(formatStageTable(fail, 1).endsWith('| 合計 | 0.0 秒 | 不合格 | 目標 5 分・上限 7 分の内 |'));
    assert.ok(formatStageTable([], 300_001).endsWith('| 合格 | 目標 5 分を超えた（上限 7 分の内） |'));
    assert.ok(formatStageTable([], 420_000).endsWith('| 合格 | 目標 5 分を超えた（上限 7 分の内） |'));
    assert.ok(formatStageTable([], 420_001).endsWith('| 合格 | 上限 7 分を超えた（遅いものを verify に移す相談をする） |'));
  });

  test('E2E スモークは 4 プロジェクト（AC-T1a-08）と 2 つの spec、③ sim は T2d まで省略', () => {
    assert.deepEqual(E2E_SMOKE_PROJECTS, ['iphone13-webkit', 'pixel7-chromium', 'desktop-chromium', 'file-chromium']);
    assert.deepEqual(E2E_SMOKE_SPECS, ['test/e2e/smoke.spec.mjs', 'test/e2e/fixtures.spec.mjs']);
    assert.deepEqual({ ...SIM_STAGE }, { enabled: false, skipNote: '省略（T2d で有効）' });
  });
});
