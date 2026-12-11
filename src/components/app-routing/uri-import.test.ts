import { describe, expect, it } from 'vitest'

import { parseUriList } from '@/components/app-routing/uri-import'

describe('parseUriList', () => {
  it('parses a vless reality node into a mihomo proxy', () => {
    const uri =
      'vless://11111111-2222-3333-4444-555555555555@1.2.3.4:443?encryption=none&security=reality&sni=www.microsoft.com&fp=chrome&pbk=PBK_ABC&sid=abcd&type=tcp&flow=xtls-rprx-vision#Reality%20Node'
    const { proxies, errors } = parseUriList(uri)
    expect(errors).toHaveLength(0)
    expect(proxies).toHaveLength(1)
    const p: any = proxies[0]
    expect(p.type).toBe('vless')
    expect(p.name).toBe('Reality Node')
    expect(p.server).toBe('1.2.3.4')
    expect(p.port).toBe(443)
    expect(p.flow).toBe('xtls-rprx-vision')
    expect(p.tls).toBe(true)
    expect(p['client-fingerprint']).toBe('chrome')
    expect(p['reality-opts']).toEqual({ 'public-key': 'PBK_ABC', 'short-id': 'abcd' })
  })

  it('parses a vless ws node (host + path)', () => {
    const uri =
      'vless://11111111-2222-3333-4444-555555555555@104.17.148.22:80?encryption=none&security=none&type=ws&host=cdn.example.com&path=%2F#WS'
    const { proxies, errors } = parseUriList(uri)
    expect(errors).toHaveLength(0)
    const p: any = proxies[0]
    expect(p.type).toBe('vless')
    expect(p.network).toBe('ws')
    expect(p['ws-opts'].path).toBe('/')
    expect(p['ws-opts'].headers.Host).toBe('cdn.example.com')
  })

  it('parses multiple links and reports bad lines', () => {
    const text = [
      'vless://11111111-2222-3333-4444-555555555555@1.2.3.4:443?encryption=none&security=tls&sni=a.com&type=tcp#ok1',
      'not-a-link',
      'ss://YWVzLTEyOC1nY206cGFzcw==@5.6.7.8:8388#ok2',
    ].join('\n')
    const { proxies, errors } = parseUriList(text)
    expect(proxies).toHaveLength(2)
    expect(errors).toHaveLength(1)
    expect(errors[0].id).toBe(0)
  })

  it('decodes a base64 subscription blob', () => {
    const inner =
      'vless://11111111-2222-3333-4444-555555555555@9.9.9.9:443?encryption=none&security=tls&sni=a.com&type=tcp#b64'
    const blob = btoa(inner)
    const { proxies } = parseUriList(blob)
    expect(proxies).toHaveLength(1)
    expect(proxies[0].name).toBe('b64')
  })
})
