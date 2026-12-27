import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCssColorFunctions } from '../src/utils/captureColorNormalize.js';

test('color(srgb ...) 归一为 rgb()', () => {
  assert.equal(
    normalizeCssColorFunctions('color(srgb 0.118235 0.428235 0.350196)'),
    'rgb(30, 109, 89)'
  );
  assert.equal(normalizeCssColorFunctions('color(srgb 1 0 0)'), 'rgb(255, 0, 0)');
});

test('带小数或百分比 alpha 归一为 rgba() 并夹取到 [0,1]', () => {
  assert.equal(normalizeCssColorFunctions('color(srgb 1 0 0 / 0.5)'), 'rgba(255, 0, 0, 0.5)');
  assert.equal(normalizeCssColorFunctions('color(srgb 0 0.5 1 / 50%)'), 'rgba(0, 128, 255, 0.5)');
  assert.equal(normalizeCssColorFunctions('color(srgb 0 0 0 / 1.5)'), 'rgb(0, 0, 0)');
  assert.equal(normalizeCssColorFunctions('color(srgb 0 0 0 / 0)'), 'rgba(0, 0, 0, 0)');
});

test('复合值（box-shadow / 渐变）中嵌入的 color() 逐处替换，其余内容保留', () => {
  assert.equal(
    normalizeCssColorFunctions('rgba(0, 0, 0, 0.2) 0px 4px 8px 0px, color(srgb 0.5 0.5 0.5 / 0.25) 0px 0px 0px 2px'),
    'rgba(0, 0, 0, 0.2) 0px 4px 8px 0px, rgba(128, 128, 128, 0.25) 0px 0px 0px 2px'
  );
  assert.equal(
    normalizeCssColorFunctions('linear-gradient(to right, color(srgb 1 0 0), color(srgb 0 0 1))'),
    'linear-gradient(to right, rgb(255, 0, 0), rgb(0, 0, 255))'
  );
});

test('普通颜色/非颜色串原样返回（不做无谓改写）', () => {
  assert.equal(normalizeCssColorFunctions('rgb(10, 20, 30)'), 'rgb(10, 20, 30)');
  assert.equal(normalizeCssColorFunctions('#e8e2d7'), '#e8e2d7');
  assert.equal(normalizeCssColorFunctions('rgba(0, 0, 0, 0.2) 0px 4px 8px 0px'), 'rgba(0, 0, 0, 0.2) 0px 4px 8px 0px');
  assert.equal(normalizeCssColorFunctions('none'), 'none');
  assert.equal(normalizeCssColorFunctions(''), '');
});

test('越界通道值夹取到 0-255，非字符串原样返回', () => {
  assert.equal(normalizeCssColorFunctions('color(srgb 1.2 -0.1 0.5)'), 'rgb(255, 0, 128)');
  assert.equal(normalizeCssColorFunctions(null), null);
  assert.equal(normalizeCssColorFunctions(undefined), undefined);
  assert.equal(normalizeCssColorFunctions(42), 42);
});
