import assert from 'node:assert/strict';
import { test } from 'node:test';
import axios from 'axios';
import { hasPublicPage } from './public-post.ts';

/** An API that answers every call with `status`. */
function answering(status: number) {
  return axios.create({
    adapter: async (config) => {
      const response = {
        status,
        data: { statusCode: status, error: 'Error', message: 'Message' },
        statusText: '',
        headers: {},
        config,
      };
      if (status < 400) return response;
      throw new axios.AxiosError('', undefined, config, null, response);
    },
  });
}

test('a post the public route returns has a page', async () => {
  assert.equal(await hasPublicPage(answering(200), 'a'), true);
});

test('a 404 means the post has no public page', async () => {
  assert.equal(await hasPublicPage(answering(404), 'a'), false);
});

test('another failure does not call the post hidden', async () => {
  assert.equal(await hasPublicPage(answering(500), 'a'), true);
});
