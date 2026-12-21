# 区域运维工作日历

这里维护工作日历的前端、服务端和测试。主站首页和其他看板保持原有发布方式。正式日历运行在独立的附件网关上，合并本目录不会自动替换正式服务。

## 功能

- 钉钉企业身份验证、系统管理员、综合行政管理员、区域负责人、区域成员和区域管理者。
- 任务下发、工作记录和照片、断线重试、月报提交与审核、PDF 下载。
- 周度、月度、专项和自定义快报。申请全国公开后，综合行政审核所选内容。新版需要重新审核。
- OA 月度快照按日期覆盖范围统计。未同步的时段不显示为零，补齐后保留旧版。

## 本地验证

在本目录执行。需要 Python 3.11 或更高版本、Node.js 22 或更高版本和 Playwright。浏览器测试可以通过 CHROME_PATH 指向现有 Chrome，也可以使用 Playwright 安装的 Chromium。

```sh
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
python online/build_online.py
python online/check_oauth.py
python online/test_oa_sync.py
python online/test_local.py
```

不设置 OM_INPUT_DIR 时，构建使用合成任务与模拟 OA 数据。测试网关位于 online/testsupport，测试数据库使用临时目录。测试中的匿名访问拒绝与断网重试属于预期场景。

## 维护与发布

- 根目录下的 JS、CSS 和 HTML 是页面源文件。assemble.py 组合模板。online/build_online.py 生成正式模式页面，拼接 om_router.py、briefs.pyfrag、http.pyfrag，并检查语法。
- 正式构建由运维环境提供仓库外的 OM_INPUT_DIR，内含 source.json（任务配置、固定工作、网点）和 oa.json（已校验的城市日汇总）。OM_ADMIN_SHA 使用已有的系统管理员身份摘要。请勿把这些值写入 Git。
- 共享网关 gateway.py 由服务器维护，负责既有附件路由、钉钉应用配置及请求接口。测试替身不能部署。现有部署脚本依赖该网关及其 systemd 服务。
- 打包时还需通过环境配置 OM_CORP_ID 和 OM_CLIENT_ID 进行匹配检查。python online/package.py 仅生成本地部署文件。部署与网关重启是独立操作。正式更新前备份数据库和照片目录，更新后核对登录、匿名拒绝、区域隔离和附件服务。
- 不提交生成的 dist、部署文件、生产数据、登录凭证、照片、人员配置和测试截图。
