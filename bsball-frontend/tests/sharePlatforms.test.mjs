import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFacebookShareUrl,
  buildWhatsappShareUrl,
  buildXShareUrl
} from '../src/utils/sharePlatforms.js';

test('WhatsApp：标题与链接编码进 text 参数', () => {
  const url = buildWhatsappShareUrl('https://x.test/g?a=1&b=2', '道奇 5 : 3 洋基');
  assert.equal(url, `https://wa.me/?text=${encodeURIComponent('道奇 5 : 3 洋基\nhttps://x.test/g?a=1&b=2')}`);
});

test('WhatsApp：无标题时只编码链接', () => {
  assert.equal(
    buildWhatsappShareUrl('https://x.test/g'),
    `https://wa.me/?text=${encodeURIComponent('https://x.test/g')}`
  );
});

test('Facebook：链接编码进 u 参数', () => {
  assert.equal(
    buildFacebookShareUrl('https://x.test/g?a=1'),
    `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent('https://x.test/g?a=1')}`
  );
});

test('X：url 与可选 text 参数', () => {
  assert.equal(
    buildXShareUrl('https://x.test/g', '道奇 5 : 3 洋基'),
    `https://twitter.com/intent/tweet?url=${encodeURIComponent('https://x.test/g')}&text=${encodeURIComponent('道奇 5 : 3 洋基')}`
  );
  assert.equal(
    buildXShareUrl('https://x.test/g'),
    `https://twitter.com/intent/tweet?url=${encodeURIComponent('https://x.test/g')}`
  );
});
