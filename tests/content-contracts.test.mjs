import assert from 'node:assert/strict';
import test from 'node:test';

import { articleSchema, authorSchema, projectSchema } from '../src/schemas/content.ts';
import {
  assertContentIntegrity,
  isArticleRoutable,
  isArticleVisible,
  isProjectVisible,
  sortArticles,
} from '../src/utils/content.ts';

const validArticle = {
  title: 'A useful article',
  slug: 'a-useful-article',
  description: 'A sufficiently descriptive summary for the article.',
  publishedAt: new Date('2026-09-18T00:00:00Z'),
  draft: false,
  fixture: false,
  tags: ['Tools'],
  authors: ['dj'],
  heroImage: '/social-card.png',
  heroImageAlt: 'Useful Stash title card',
  seo: { canonical: null, noindex: false },
};

test('article schema accepts a complete ordinary article and nullable platform links', () => {
  assert.equal(articleSchema.safeParse(validArticle).success, true);
  assert.equal(articleSchema.safeParse({ ...validArticle, socialImage: '/images/articles/card.png' }).success, true);
  assert.equal(articleSchema.safeParse({ ...validArticle, socialImage: 'card.png' }).success, false);
  assert.equal(authorSchema.safeParse({
    name: 'DJ Wynyard-McClay', slug: 'dj', role: 'Author and creator', bio: null, avatar: null,
    avatarAlt: 'DJ Wynyard-McClay', website: 'https://usefulstash.com',
    socials: { github: null, x: null, bluesky: null, mastodon: null, twitch: null, youtube: null, linkedin: null },
    seo: { canonical: null, noindex: false },
  }).success, true);
});

test('article schema accepts podcast audio with duration, series and episode', () => {
  const withAudio = {
    ...validArticle,
    duration: '50:49',
    series: 'Useful Stash',
    episode: 1,
    audio: { url: '/blog-articles/audio/season-01/episode-001/a-useful-article-s01e001.mp3', mimeType: 'audio/mpeg', bytes: 54402989 },
    podcast: { guid: 'urn:uuid:019d0000-0000-7000-8000-000000000001', season: 1, episodeType: 'full', explicit: false, spotify: null, applePodcasts: null },
  };
  const result = articleSchema.safeParse(withAudio);
  assert.equal(result.success, true);
  assert.equal(result.data.audio.url, 'https://media.usefulstash.com/blog-articles/audio/season-01/episode-001/a-useful-article-s01e001.mp3');
  assert.equal(articleSchema.safeParse({ ...withAudio, duration: '50:9' }).success, false);
  assert.equal(articleSchema.safeParse({ ...withAudio, duration: '1:02:03' }).success, true);
  assert.equal(articleSchema.safeParse({ ...validArticle, duration: '10:00' }).success, false);
});

test('author schema accepts a local portrait and reusable profile details', () => {
  const result = authorSchema.safeParse({
    name: 'DJ Wynyard-McClay',
    slug: 'dj',
    role: 'God of Vortexa',
    bio: 'DJ turns complicated systems into useful things.',
    avatar: '/images/authors/dj.png',
    avatarAlt: 'Portrait of DJ Wynyard-McClay',
    website: 'https://usefulstash.com',
    profile: {
      location: 'Adelaide, SA & Sydney, NSW',
      experience: '20+ years',
      specialties: ['C# and modern .NET', 'Platform architecture'],
    },
    socials: {
      github: 'https://github.com/danijeljw',
      x: 'https://x.com/danijeljw',
      bluesky: null,
      mastodon: null,
      twitch: null,
      youtube: 'https://www.youtube.com/@usefulstash',
      linkedin: 'https://au.linkedin.com/in/djwynyard',
    },
    seo: { canonical: 'https://usefulstash.com/authors/dj/', noindex: false },
  });

  assert.equal(result.success, true);
  assert.equal(result.data?.avatar, '/images/authors/dj.png');
  assert.deepEqual(result.data?.profile?.specialties, ['C# and modern .NET', 'Platform architecture']);
});

test('article schema rejects incomplete media and episode blocks', () => {
  const invalid = [
    { ...validArticle, articleAudio: { url: '/narration.mp3', mimeType: 'audio/mpeg' } },
    { ...validArticle, audio: { url: '/episode.mp3', mimeType: 'audio/mpeg' } },
    { ...validArticle, video: { hosted: '/episode.mp4' } },
    { ...validArticle, episode: 1 },
    { ...validArticle, podcast: { guid: 'urn:uuid:019d0000-0000-7000-8000-000000000001', season: 1, episodeType: 'full' } },
    { ...validArticle, heroImageAlt: undefined },
  ];

  for (const candidate of invalid) assert.equal(articleSchema.safeParse(candidate).success, false);
});

test('content integrity rejects duplicate slugs, duplicate episodes, and unknown authors', () => {
  const episode = {
    ...validArticle,
    episode: 1,
    audio: { url: 'https://media.usefulstash.com/episode.mp3', mimeType: 'audio/mpeg', bytes: 123 },
    podcast: {
      guid: 'urn:uuid:019d0000-0000-7000-8000-000000000001', season: 1, episodeType: 'full', explicit: false,
      spotify: null, applePodcasts: null,
    },
  };
  assert.throws(() => assertContentIntegrity([{ id: 'one', data: episode }, { id: 'two', data: episode }], ['dj']), /duplicate slug/i);
  assert.throws(() => assertContentIntegrity([{ id: 'one', data: episode }, { id: 'two', data: { ...episode, slug: 'another' } }], ['dj']), /duplicate season\/episode/i);
  assert.throws(() => assertContentIntegrity([{ id: 'one', data: { ...validArticle, authors: ['missing'] } }], ['dj']), /unknown author/i);
});

test('publishable selectors exclude fixtures, drafts, and noindex content in production', () => {
  assert.equal(isArticleVisible(validArticle, true), true);
  assert.equal(isArticleVisible({ ...validArticle, fixture: true }, true), false);
  assert.equal(isArticleVisible({ ...validArticle, fixture: true }, false), true);
  assert.equal(isArticleVisible({ ...validArticle, draft: true }, true), false);
  assert.equal(isArticleVisible({ ...validArticle, draft: true }, false), true);
  assert.equal(isArticleRoutable({ ...validArticle, draft: true }, true), false);
  assert.equal(isArticleRoutable({ ...validArticle, draft: true }, false), true);
  assert.equal(isArticleVisible({ ...validArticle, seo: { canonical: null, noindex: true } }, true), false);
  assert.equal(isProjectVisible({ draft: true }, true), false);
  assert.equal(isProjectVisible({ draft: true }, false), true);
});

test('article sorting uses published date descending and slug as a stable tie-breaker', () => {
  const sorted = sortArticles([
    { data: { ...validArticle, slug: 'z-last' } },
    { data: { ...validArticle, slug: 'a-first' } },
    { data: { ...validArticle, slug: 'newer', publishedAt: new Date('2026-09-19T00:00:00Z') } },
  ]);
  assert.deepEqual(sorted.map((entry) => entry.data.slug), ['newer', 'a-first', 'z-last']);
});

test('project schema stays deliberately separate from episode metadata', () => {
  const project = {
    title: 'Local draft project', slug: 'local-draft-project',
    description: 'A local-only project used to exercise draft behavior.',
    publishedAt: new Date('2026-09-18T00:00:00Z'), lastUpdated: new Date('2026-09-18T00:00:00Z'), draft: true,
  };
  assert.equal(projectSchema.safeParse(project).success, true);
  assert.equal(projectSchema.safeParse({ ...project, episode: 1 }).success, false);
});
