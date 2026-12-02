import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script = fileURLToPath(new URL('../public/downloads/make-ringtone.sh', import.meta.url));
const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0 && spawnSync('ffprobe', ['-version']).status === 0;

function run(args, dir) {
  return spawnSync('bash', [script, ...args], {
    encoding: 'utf8',
    env: { ...process.env, RINGTONE_DIR: dir, RINGTONE_NO_REVEAL: '1' },
  });
}

function probe(file) {
  const result = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name:format=duration', '-of', 'json', file], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

test('make-ringtone.sh parses', () => {
  const result = spawnSync('bash', ['-n', script], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});

test('make-ringtone.sh rejects bad input', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ringtone-'));
  try {
    assert.equal(run([join(dir, 'missing.mp4'), 'Tone'], dir).status, 1);
    assert.equal(run([script, '../escape'], dir).status, 1);
    assert.equal(run([], dir).status, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('make-ringtone.sh turns a video into a 29-second audio-only m4r', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ringtone-'));
  try {
    const input = join(dir, 'meme.mp4');
    const made = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10:duration=40',
      '-f', 'lavfi', '-i', 'sine=frequency=440:duration=40',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', input], { encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);

    const result = run([input, 'Test Tone.m4r', '0:05'], dir);
    assert.equal(result.status, 0, result.stderr);
    const output = join(dir, 'Test Tone.m4r');
    assert.ok(existsSync(output));
    assert.match(result.stdout, /Ringtone created: .*Test Tone\.m4r/);

    const info = probe(output);
    assert.deepEqual(info.streams.map((s) => [s.codec_type, s.codec_name]), [['audio', 'aac']]);
    const duration = Number(info.format.duration);
    assert.ok(duration > 28 && duration <= 29.1, `duration ${duration}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('make-ringtone.sh fails cleanly on a video with no audio', { skip: !hasFfmpeg && 'ffmpeg not installed' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'ringtone-'));
  try {
    const input = join(dir, 'silent.mp4');
    const made = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10:duration=3',
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', input], { encoding: 'utf8' });
    assert.equal(made.status, 0, made.stderr);

    const result = run([input, 'Silent'], dir);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /audio track/);
    assert.ok(!existsSync(join(dir, 'Silent.m4r')));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
