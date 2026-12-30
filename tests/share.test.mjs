import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { parseShareToken, shareSite, shareUrl, localLink } from '../src/utils/share.ts'

globalThis.location = new URL('http://localhost:5173/')
const token = randomUUID() + '.' + randomUUID()

test('只提取令牌，支持裸串、旧相对地址、完整地址和旧查询参数', () => {
  for (const value of [token, '/#token='+token, '#token='+token, 'https://example.org/#token='+token, '/?token='+token]) {
    assert.ok(parseShareToken(' '+value+' ') === token)
  }
  for (const value of ['', 'bad', 'javascript:void(0)#token='+token, 'https://example.org/?code=x', '/#token=foo%2Fbar']) {
    assert.ok(!parseShareToken(value))
  }
})

test('仅从前端可信来源生成绝对链接，避免带入片段之外的信息', () => {
  const site = shareSite('https://drive.example.org/')
  assert.ok(shareUrl(token,site.origin)==='https://drive.example.org/#token='+token)
  assert.ok(localLink(shareSite('')))
  assert.ok(localLink(shareSite('http://127.0.0.1:8080')))
  assert.ok(!localLink(site))
  for (const bad of ['http://example.org','https://user@example.org','https://example.org/?q=a','https://example.org/#x','https://example.org/sub','file:///']) {
    assert.throws(()=>shareSite(bad))
  }
})
