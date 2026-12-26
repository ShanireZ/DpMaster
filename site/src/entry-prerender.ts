// 預繪製的伺服器端入口。頁首、摘要與探索檔要用這份產物的語言，
// 所以和頁面一起從產物提供；腳本直接讀原始碼只會得到來源語言。
export { renderRoute } from './entry-server.tsx'
export { SITE } from './config/site.ts'
export { LOCALE } from './i18n/locale.ts'
export { generateDiscoveryFiles } from './lib/discovery.ts'
export { getPageMeta } from './lib/pageMeta.ts'
export { renderRouteHead } from './lib/seoHead.ts'
