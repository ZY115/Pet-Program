/**
 * 整个 E2E 运行只启动一次开发者工具自动化会话（端口 9420），各测试文件连接 / 断开同一会话。
 * 原因：自动化会话关闭后，开发者工具在重启前无法再次被 launch，多个测试文件各自启动会失败。
 * 若启动失败（上次会话残留），先退出开发者工具再重试一次。
 */
const path = require('path')
const { spawnSync } = require('child_process')
const automator = require('miniprogram-automator')
const { CLI, AUTO_PORT } = require('./helpers')

module.exports = async () => {
  const opts = { cliPath: CLI, projectPath: path.resolve(__dirname, '../..'), port: AUTO_PORT }
  let mp
  try {
    mp = await automator.launch(opts)
  } catch (e) {
    console.log('\n[e2e] 开发者工具自动化会话异常，重启开发者工具后重试…')
    spawnSync(CLI, ['quit'], { stdio: 'ignore' })
    await new Promise((r) => setTimeout(r, 4000))
    mp = await automator.launch(opts)
  }
  mp.disconnect()
}
