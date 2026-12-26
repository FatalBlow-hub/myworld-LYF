/** 测试工具 — 把 src 下的 TS 模块原样读进 Node 来测纯逻辑（存档清理、日历、手册条目、商店价目这些）。
 *
 *  走 vite 的 SSR 加载器：带类型、不带后缀、目录 index 的 import 都由 vite 照游戏里的规矩解析，测试不用自己编译；
 *  不装任何新的测试依赖——测试文件是纯 .mjs，由 Node 自带的 node:test 跑：npm test（见 package.json）。
 *
 *  用法:
 *    const { migrateSave } = await load('/src/core/Save.ts');     // 路径从项目根写起
 *    ...
 *    await shutdown();                                             // 测试收尾时关掉加载器，进程才退得干净 */

import { createServer } from 'vite';

let server;

/** 所有测试共用一个 vite 服务：中间件模式、不读 vite.config.ts（那里写死了 5174 端口和代理）、不开 HMR、不监听端口、不盯文件改动 */
async function vite() {
  server ??= await createServer({
    configFile: false,
    root: process.cwd(),
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  return server;
}

/** 读一个 src 下的模块（返回它的导出）。只在测试里用，别让 src 里的代码反过来依赖这里 */
export async function load(path) {
  return (await vite()).ssrLoadModule(path);
}

/** 测试都跑完后调用：关掉 vite 服务 */
export async function shutdown() {
  await server?.close();
  server = undefined;
}
