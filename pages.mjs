import { build, loadEnv } from 'vite'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'
import { adminPages, pages } from './packages/components/portal.ts'

const sites = ['admin', 'company', 'agency']
const output = 'build/pages'
const prefix = (process.env.PAGES_BASE_PATH || '').replace(/^\/+|\/+$/g, '')
const folders = sites.map(site => process.env[site.toUpperCase() + '_PATH'] || site)
if ([...folders, ...(prefix ? prefix.split('/') : [])].some(part => !/^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(part)) ||
    new Set(folders.map(path => path.toLowerCase())).size !== sites.length ||
    folders.some(path => path.toLowerCase() === 'index.html')) {
  throw new Error('배포 경로가 올바르지 않거나 중복됩니다.')
}

for (const [index, site] of sites.entries()) {
  const root = 'apps/' + site
  const env = process.env.GITHUB_ACTIONS ? process.env : loadEnv('production', root)
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(env.VITE_SUPABASE_URL || '') ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.VITE_SUPABASE_PUBLISHABLE_KEY || '')) {
    throw new Error(site + '의 VITE_SUPABASE_URL 및 VITE_SUPABASE_PUBLISHABLE_KEY를 확인하세요.')
  }
  const folder = folders[index]
  const base = '/' + (prefix ? prefix + '/' : '') + folder + '/'
  const define = {}
  if (site === 'admin') {
    for (const runner of ['company', 'agency']) {
      const key = 'VITE_' + runner.toUpperCase() + '_URL'
      const path = (prefix ? '/' + prefix : '') + '/' + folders[sites.indexOf(runner)] + '/'
      define['import.meta.env.' + key] = JSON.stringify(env[key] || path)
    }
  }
  await build({ root, base, define, build: { outDir: 'build' } })
  const manifestPath = root + '/build/manifest.webmanifest'
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
  manifest.id = base
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n')
  const dest = output + '/' + folder
  await cp(root + '/build', dest, { recursive: true })
  const entry = await readFile(dest + '/index.html', 'utf8')
  if (!entry.includes('href="' + base + 'manifest.webmanifest"') || !entry.includes('src="' + base + 'assets/')) {
    throw new Error('배포 경로 확인 실패 ' + base)
  }
  // Pages에서 직접 열거나 새로고침한 경로에도 같은 앱 진입점을 제공한다.
  const routes = site === 'admin' ? adminPages : Object.keys(pages)
  for (const route of routes) {
    await mkdir(dest + '/' + route, { recursive: true })
    await writeFile(dest + '/' + route + '/index.html', entry)
  }
  console.log(site, base, routes.length, 'routes')
}
await writeFile(output + '/index.html',
  '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=./' + folders[0] + '/">')
