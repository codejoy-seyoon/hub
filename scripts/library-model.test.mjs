import test from 'node:test';
import assert from 'node:assert/strict';
import { seedState, filterPosts, postError, isLibraryState } from '../lib/library/model.ts';

test('자료실·지역·출처를 구분하고 여러 검색어를 함께 적용한다', () => {
  const { posts } = seedState();
  assert.equal(filterPosts(posts, 'region', '', [], 'all').length, 2);
  assert.deepEqual(filterPosts(posts, 'region-0', '', [], 'all').map(p => p.id), ['seoul']);
  assert.equal(filterPosts(posts, 'all', '', [], 'members').length, 2);
  assert.deepEqual(filterPosts(posts, 'all', '원투원 양식', [], 'all').map(p => p.id), ['meeting']);
  assert.equal(filterPosts(posts, 'all', '존재하지않는검색어', [], 'all').length, 0);
  assert.equal(filterPosts(posts, 'all', '서로에게', [], 'all')[0].id, 'meeting');
});

test('임시 글은 공개 목록·책갈피에서 제외하고 고정 자료가 먼저 나온다', () => {
  const { posts } = seedState();
  posts[0].draft = true;
  assert.deepEqual(filterPosts(posts, 'drafts', '', [], 'all').map(p => p.id), ['welcome']);
  assert.equal(filterPosts(posts, 'all', '', [], 'all').some(p => p.id === 'welcome'), false);
  assert.deepEqual(filterPosts(posts, 'saved', '', ['welcome', 'tips'], 'all').map(p => p.id), ['tips']);
  posts.find(p => p.id === 'tips').updatedAt = '2026-12-11T00:00:00.000Z';
  assert.equal(filterPosts(posts, 'all', '', [], 'all')[0].id, 'meeting');
});

test('제목·저장 위치·첨부 용량을 검증한다', () => {
  const post = seedState().posts[0];
  assert.equal(postError(post), null);
  assert.match(postError({ ...post, title: ' ' }), /제목/);
  assert.match(postError({ ...post, channel: 'missing' }), /공간/);
  assert.match(postError({ ...post, attachments: [{ size: 21 * 1024 * 1024 }] }), /20MB/);
  assert.match(postError({ ...post, attachments: Array.from({ length: 6 }, () => ({ size: 1 })) }), /5개/);
});

test('손상된 저장 자료는 거절하고 Blob 첨부의 복원 형식을 확인한다', () => {
  assert.equal(isLibraryState(seedState()), true);
  assert.equal(isLibraryState({ ...seedState(), posts: [null] }), false);
  for (const key of ['blocks', 'comments', 'attachments']) {
    const state = seedState(); state.posts[0][key] = [null];
    assert.equal(isLibraryState(state), false);
  }
  const state = seedState();
  const blob = new Blob(['첨부 시험'], { type: 'text/plain' });
  state.posts[0].attachments = [{ id: 'test', name: 'check.txt', type: blob.type, size: blob.size, blob }];
  assert.equal(isLibraryState(structuredClone(state)), true);
  state.posts[0].updatedAt = 'invalid';
  assert.equal(isLibraryState(state), false);
});
