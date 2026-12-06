const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.resolve(__dirname, '..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

const CLIENT_URL = 'https://id.data-viz-lectures.com/lib/dvz-share-publish.v1.js';

// Sharing goes through the shared client (window.DVZSharePublish). It is loaded by the
// editor only, alongside the header libraries, and this repository keeps no copy of it.
test('the editor loads the shared share-publish client and keeps its load in a promise', () => {
  const html = read('index.html');

  assert.equal(html.split(CLIENT_URL).length - 1, 1, 'named once');
  assert.ok(html.includes(`window.dvzSharePublishLib = loadScript('${CLIENT_URL}')`));
  // Inside the block that an embed skips, before the header libraries are awaited.
  assert.ok(html.indexOf("get('embed') === '1'") < html.indexOf(CLIENT_URL));
  assert.ok(html.indexOf(CLIENT_URL) < html.indexOf('dataviz-auth-client.v1.js'));
  // Not a parser-blocking <script src>.
  assert.doesNotMatch(html, /<script[^>]+dvz-share-publish/);
  assert.equal(read('share.html').includes('dvz-share-publish'), false);
});

test('dvzPublishShareFromProject calls the shared client instead of fetching the function itself', () => {
  const helpers = read('js/dvz-helpers.js');
  const start = helpers.indexOf('async function dvzPublishShareFromProject(');
  const body = helpers.slice(start, helpers.indexOf('\n  }\n', start));

  assert.ok(start > 0);
  assert.match(body, /await root\.dvzSharePublishLib;/);
  assert.match(body, /client\.publish\(\{/);
  assert.match(body, /functionName: TOOL_CONFIG\.publishFunction/);
  assert.match(body, /lang: resolveLocale\(\)/);
  assert.match(body, /share_lib_unavailable/);
  assert.match(helpers, /publishFunction: 'publish-weighted-directed-flow-map-share'/);
  // No request of our own to the Edge Function, and no token handling left behind.
  assert.doesNotMatch(helpers, /functions\/v1/);
  assert.doesNotMatch(helpers, /X-Dataviz-Authorization/);
  assert.doesNotMatch(helpers, /dvzGetDatavizAccessToken/);
});

test('both pages load the same version of js/dvz-helpers.js', () => {
  const version = (html) => (html.match(/js\/dvz-helpers\.js\?v=(\d+)/) || [])[1];
  assert.ok(version(read('index.html')));
  assert.equal(version(read('index.html')), version(read('share.html')));
});
