# Aegis Bench 前端 demo

Aegis Bench 的前端演示，包括对外站点和内部的评测中台。对外站点按 Figma 文件 [Aegis Bench](https://www.figma.com/design/tozbvKVPYuRZEWHUhoSthz) 中「01 · 对外站点」的设计实现；中台按「02 · 内部中台」的页面结构实现，并与对外站点共用一套设计系统。接口用 TypeSpec 声明；数据由浏览器中的 mock 服务端提供，它只实现接口声明的操作，读的是仓库里 `public/data/` 下的静态文件，因此不需要后端。

预览地址是 <https://profile.aoyangfang.top/aegis-bench-site/>。每次推送到 main，GitHub Actions 会重新构建并发布到 GitHub Pages（见 `.github/workflows/pages.yml`）；站点挂在仓库名的路径下，构建以这个路径为 base。mock 运行在 service worker 里，只能通过 HTTPS 访问。

只发布一个评测基准时，可以[下载独立仓库模板](https://profile.aoyangfang.top/aegis-bench-site/downloads/benchmark-starter.zip)，也可以先看[单独构建的 Bench E 示例](https://profile.aoyangfang.top/aegis-bench-site/standalone/)。独立站可托管在自己的 GitHub 仓库、子路径或域名下。

## 运行

```bash
npm install
npm run dev      # 先由 TypeSpec 生成 OpenAPI 与前端类型，再启动开发服务器
npm run build    # 生产构建；mock 服务随构建一起发布
npm run check    # 类型检查、oxlint、样式检查、译文检查与数据检查
npm run mock     # 在本地启动 mock 服务：接口 http://127.0.0.1:4010/api，接口文档 http://127.0.0.1:4010/docs
```

mock 的 service worker 只能在 HTTPS 或 localhost 下运行。从别的机器用 HTTP 地址打开时，页面不启动 service worker，接口请求由开发或预览服务器转发给 `npm run mock`，所以要同时运行两者，例如 `npm run mock` 加上 `npx vite preview --host`。同一台机器上并排运行两份站点时，用环境变量 `MOCK_PORT` 给每份的 mock 服务和它的预览服务器指定同一个端口。

在 HTTPS 或 localhost 上也需要使用服务端接口时，用 `VITE_CONSOLE_SERVER=1 npm run build` 构建，或在启动开发服务器时设置同一变量。服务端用环境变量 `CONSOLE_PASSWORD` 启动 `npm run mock` 后，中台需要登录。此密码只用于服务端，不写入前端构建。默认的静态 demo 仍使用浏览器内的 mock。

接入其他记录来源时，服务端可给 `openRecords` 传入按请求返回 `RecordScope` 的函数，指定本次请求读取的索引和文件。未指定的文件继续从数据目录读取。运行的 `replay` 和 `gradingEvidence` 可按需加载。服务端可用 `consoleRunHandler` 补充流量样例，用 `consoleTaskResultsHandler` 读取验证记录。提供实时构造接口时，可在对应的 `BenchmarkIndexes` 上设置 `monitor: 'live'`。数据源的转换逻辑留在服务端。

## 规范

- [工程规范](CONTRIBUTING.md)：目录、接口先行与 mock、语言、内容、代码规则、检查与验证、提交。
- [设计规范](src/ui/README.md)：令牌、文字、颜色、控件、动效、焦点、主题与组件清单。`src/ui` 是一个独立的设计系统目录，可以整体复制到别的项目中参考。

## 结构

| 位置 | 内容 |
|---|---|
| `spec/main.tsp` | 接口入口与对外接口：环节、评测基准、排行榜、任务、运行、模型、语言 |
| `spec/console/` | 中台接口，按领域分文件：登录会话、汇总结果、任务、任务对照、运行、模型、展示集、轨迹分析、发布、工作区、成员、设置、报告 |
| `spec/atif.tsp` | 运行轨迹的格式，ATIF-v1.8，按 Harbor 的参考模型（`harbor.models.trajectories`）声明 |
| `spec/data.tsp` | 数据目录里每种文件的格式，生成发布用的 JSON Schema 和 mock 的类型 |
| `src/` | 站点代码，按层分目录：设计系统 `ui`、业务组件 `components`、地址 `routes`、对外站点与中台的页面 `pages`；各层的职责和依赖方向见工程规范 |
| `content/` | 综合站首页、各评测基准的介绍页和独立首页、研究报告（MD/MDX） |
| `public/data/` | mock 服务端读取的评测记录：评测基准、任务、运行、轨迹、轨迹分析与发布记录 |
| `scripts/` | 仓库自带的检查脚本（译文、数据）与本地 mock 服务 |
| `framework/`、`templates/benchmark/` | 独立站框架的包声明与类型、生成独立仓库时使用的首页、配置和发布工作流 |
| `examples/` | 接入示例：Bench E 数据的离线生成程序，演示怎样从代码推出世界和足迹（见「接入新的评测基准」） |

## 编排综合站首页

编辑 [中文首页](content/landing/zh-CN.mdx)（`/`）或[英文首页](content/landing/en.mdx)（`/en`）。两种语言可以使用不同的布局。要做一个只有标题和排行榜的首页，把对应文件的**全部内容**替换为：

```mdx
# 智能体评测

<Leaderboard benchmark="bench-e" />
```

默认布局提供站点导航和页脚。正文按 MDX 的顺序显示，可以混排 Markdown、[通用内容块](CONTRIBUTING.md#内容)和自己导入的 React 组件。以 `/` 开头的站内链接保留当前语言。

- `Leaderboard` 展示指定评测基准的前三名，点击名称进入完整排行榜。省略 `benchmark` 时采用目录中第一个已发布的评测基准。
- `<Benchmarks />` 列出已发布的评测基准，`<Reports />` 按日期从新到旧列出当前语言的报告。两者都可用 `limit={3}` 限制条数。
- `ButtonLink`、`TextLink`、`Institutions`、`News` / `Update`、`Team` / `Member`、`Paper` 和 `Contact` 可单独使用。`Contact` 读取中台设置的对外联系邮箱。

示例通过 `import * as Loop` 和 `export default Loop.Layout` 启用双环布局。`Loop.Hero` 放标题和入口，紧随其后的 `Loop.Lifecycle` 展示环节图和选中环节的成绩。版本可写在 `Loop.Lifecycle` 的 `edition` 属性中，更新日期取自评测基准目录。选择只有一个评测基准的已发布节点会直接打开该基准，多个时会列出可选项。用图下的箭头可逐个浏览所有环节。后续内容可用 `Loop.Panel`、`Loop.Pair` 和 `Loop.Closing` 组合。需要完全自定义页面时，可将自己的布局组件作为 MDX 的默认导出，在其中渲染 `children`。

## 一个评测基准一个仓库

[下载模板](https://profile.aoyangfang.top/aegis-bench-site/downloads/benchmark-starter.zip)后解压，用 Node.js 26 在解压目录执行 `npm ci` 和 `npm run dev`。模板带有 Bench E 的公开示例、固定版本的框架包、依赖锁文件和 GitHub Pages 工作流。只需这个目录就能开发和部署。

也可以从已准备好数据的本仓库生成一个新项目。下面的命令选择 `bench-e`，目标可以是新目录或刚初始化的空 Git 仓库。

```bash
npm ci
npm run create:benchmark -- ../my-benchmark bench-e
cd ../my-benchmark
npm ci
npm run dev
```

- 用 `benchmark.config.ts` 设置名称、图标、导航、分享摘要和综合站地址。删掉 `hubUrl` 即可隐藏回流链接。
- 在 `landing/zh-CN.mdx` 和 `landing/en.mdx` 里编排整页，可分别使用内置内容块和 `components/` 下自己的 React 组件。只提供一种语言时会复用这份首页。
- `data/` 只包含一个基准。导出和构建时只保留当前发布版本的组合、对应运行和公开任务文件。较大的记录可以留在固定提交的 Hugging Face 数据集中。发布前仍要核对任务、评分和轨迹原文是否允许公开。
- 首页、运行记录、任务文件和排行榜分别在部署目录下的 `/`、`/runs/`、`/tasks/` 和 `/leaderboard/`。两种语言都能直接分享选中的文件、评分和[某一步轨迹](https://profile.aoyangfang.top/aegis-bench-site/standalone/runs/?task=task-001&run=bench-e.task-001.jia-x.1&tab=trajectory&step=3)。
- 在新仓库的 **Settings → Pages → Source** 选择 **GitHub Actions**。提交生成目录的内容后推送到 `main` 即可发布。其他静态服务器可以直接托管 `npm run build` 生成的 `dist/`。子路径部署用 `npm run build -- --base=/my-benchmark/`。

具体目录、组件用法和升级方式见[模板说明](templates/benchmark/README.md)。`templates/benchmark/` 是生成器的输入，下载包或上述命令生成的目录才包含依赖和数据。

### 从综合站链接到独立仓库

在综合站增加 `content/benchmarks/<id>/site.json`，即可在评测基准列表展示独立首页链接。只有这个文件也能接入。如果这个编号在综合站已有介绍页，页首的独立首页链接也会使用这里的地址。原先分享的 `/b/<id>/` 地址仍然有效。

```json
{
  "name": "Bench E",
  "url": {
    "zh-CN": "https://example.org/bench-e/",
    "en": "https://example.org/bench-e/en/"
  }
}
```

两种语言使用相同地址时，`url` 可以直接写成一个完整的 HTTP 或 HTTPS 网址。

## 单个评测基准的独立入口

同一个站点可以分别宣传已发布的评测基准。聚合站保留原有的 `/benchmarks/<id>` 介绍页，页首的独立首页链接可进入该基准。独立导航中点击基准名回到它的首页，点击 Aegis Bench 标识回到综合站。复制链接按钮保留当前语言、筛选、任务、运行和选中的轨迹步骤。

| 页面 | 站内路径 | 示例 |
|---|---|---|
| 独立首页 | `/b/<id>/` | [Bench D](https://profile.aoyangfang.top/aegis-bench-site/b/bench-d/) · [Bench E](https://profile.aoyangfang.top/aegis-bench-site/b/bench-e/) |
| 任务与运行 | `/b/<id>/runs/` | [查看某次运行的第 3 步](https://profile.aoyangfang.top/aegis-bench-site/b/bench-e/runs/?task=task-001&run=bench-e.task-001.yi-x.1&tab=trajectory&step=3) |
| 任务文件 | `/b/<id>/tasks/?task=<任务编号>` | [查看任务原文](https://profile.aoyangfang.top/aegis-bench-site/b/bench-e/tasks/?task=task-001&path=instruction.md) |
| 排行榜 | `/b/<id>/leaderboard/` | [Bench D 排行榜](https://profile.aoyangfang.top/aegis-bench-site/b/bench-d/leaderboard/) |

英文路径前加 `/en`。以上路径均相对于站点的部署目录。构建时会为这些入口生成静态 HTML，分享预览采用基准名称和当前发布版本的对应语言摘要。没有发布记录的基准不生成入口。

### 编排独立首页

在 `content/benchmarks/<id>/landing/` 下创建 `zh-CN.mdx` 或 `en.mdx`，按语言分别设置。每份文件控制整页正文，包括首屏。没有配置的语言使用基准简介、环节示意图和原有的同语言介绍页。修改内容后重新构建即可，无需修改路由或复制评测记录。

例如，Bench E 把可点击的轨迹放在首屏，接着列出任务。下面的块可以调整顺序、删减，或替换为自己的 MDX 内容。

```mdx
<Hero title="在现有代码库中实现新功能">
  <Trajectory run="bench-e.task-001.yi-x.1" from={1} />
</Hero>

## 任务与运行

<TaskRuns task="task-001" />

## 排行榜

<Leaderboard top={3} />
```

- `Hero` 的 `title`、`summary` 分别默认为基准名和当前版本简介。可在其中放 `<Scene />`、轨迹或自己的内容，也可以省略整个 `Hero` 并用 Markdown 一级标题开篇。
- `Tasks` 默认展示前 4 个任务，点击任务可查看该题的运行记录、评分、轨迹和同题对照。导航中的「任务与运行」始终提供完整列表。
- `TaskRuns` 按任务编号展示该题的运行记录。首页最多显示一次同题对照容纳的运行数，每次运行都有评分和轨迹链接，点击任务可查看其余运行。
- `Trajectory` 使用本基准已发布的运行编号，从 `from` 指定的步骤起展示最多 5 步，默认从第 1 步开始。每一步都能直达完整轨迹中的相应位置。
- `<Flow sequence>` 用箭头连接前后相依的步骤，在窄屏上按顺序纵向排列。普通 `<Flow>` 为每一项显示序号。
- 还可使用 `Leaderboard`、`ResourceFrontier`、`RecentRuns`、`RunCard`、`RunNumber`、`Citation` 和介绍页的其他内容块。可对照 [Bench D 首页](content/benchmarks/bench-d/landing/zh-CN.mdx) 和 [Bench E 首页](content/benchmarks/bench-e/landing/zh-CN.mdx)。

综合站的基准介绍页在正文内展示可切换视图的排行榜。普通榜单用 `<Leaderboard top={5} />` 指定每次加载的条数，省略 `top` 时每次加载 20 条。多指标榜单使用该基准配置的图表和筛选项。独立首页上的 `Leaderboard` 保留精简展示，最多列出前 5 个组合。

## 运行记录

每个评测基准有一个运行记录页。按题目查看时，左栏列出任务，中栏列出各组合在这道任务上的运行。按模型查看时，左栏列出组合，中栏列出这个组合在各道任务上的运行。右栏显示选中运行的输入、输出、评分方式、失败原因和执行轨迹，具体标签取决于发布的记录。按题目时可以切到「对照」，从当前发布的组合中选 1 到 4 次运行并排对照。对照方式与中台任务页相同，公开页省略失败分类。排行榜的一行进入这个组合的按模型视图。窄屏上逐层进入。

## 评测中台

中台在 `/console`（英文 `/en/console`），整个中台都要登录，只有成员能登录。成员分三种角色：所有成员都能查看全部记录；编辑还能起草、发布和恢复版本；管理员还能管理成员和设置。页面只给出当前角色能做的操作，接口拒绝其余的。对外站点不放中台的入口，进入中台要在地址栏输入 `/console`。演示环境不要求登录：浏览器既没登录也没退出过时，mock 服务端在读取会话时直接以 `lin.fang`（管理员）登录；退出后不再自动登录，可以在登录页换用 `zhou.yu`（编辑）或 `he.ming`（只读），成员的密码都是 `demo`。中台汇集每个评测基准的全部记录：执行失败的运行列出但不计入结果，失败运行经复核分为模型错误、评分错误和任务缺陷。

设置里的对外联系邮箱由对外站点的首页和「关于我们」读取。

质检一道任务时，在任务页的「对照」标签里，从各组合的运行中选 1 到 4 次并排比较。页面按渐进式披露组织：
- 先给出每次运行都相同的输入；
- 再逐行对齐各次运行的输出和区别，例如改了哪些文件、各项检查的判定、最终回复、轨迹概览，各次运行不一致的行带圆点；
- 点一个文件、一项检查或最终回复，就在原处展开，各次运行的 diff、实际输出或全文并排在各自的列里；文件可以全部展开；
- 点一次运行的轨迹，从右侧打开侧栏查看整条轨迹，侧栏可以换成别的运行或两次并排，并排时按提交对齐，每一步可以点开查看原始记录。

标注模型给步骤的标注会高亮出来，可以按类别筛选，理由放在悬浮说明里。对照选了哪些运行、展开了哪些行、侧栏开着哪些运行、按什么筛选，都写在地址里。中台运行页上的「与同一任务的运行对照」从这次运行开始对照。

声明了世界分层的评测基准（目前是 Bench C 和 Bench E，见下文 `worldLayers`），中台运行页上有「回放」，把运行按步放在它作用的世界上：标题下是播放控制和逐层的时间线，其下左栏是轨迹，中间按层画出任务的世界。各评测基准的分层不同：Bench C 是代码、服务和部署三层；Bench E 是没有部署的编码任务，分为模块、代码和测试三层：模块图里父包框住子包，代码树从目录一直细到类和函数并画出函数之间的调用，测试按文件分组，标出每次运行后失败的用例。
- 每个节点按运行到这一步为止对它做过的事着色：只在输出中出现、读取、修改；当前步骤操作的节点填色，它在其他层的关联节点描边并连线；这一步的事件（新增、移除、变更，例如重启后替换的 pod、恢复的服务）在节点上标出。
- 回放默认打开「足迹」视图，只画运行到这一步为止碰过的节点和包含它们的节点，因为整个世界可能很大；「全局」视图画出全部节点。树形的层有两种排法，在「足迹 / 全局」旁切换，选择写进地址：默认像 `tree` 命令那样，子目录缩进排在上级下面；塔形则让子目录在父目录下方排成一行，目录自己的文件在它下面竖着列。层根上的散节点收进 `./`。足迹里每个目录的文件按可见、读取、写入各保留最近几个，子目录合计保留同样多个（当前步骤碰过的子目录总在，也占名额），其余收进折叠组；当前步骤读完或写完的目录整个收起成反色的折叠组。目录、主机这类节点也可以手动收起，收起的节点跨步保留，直到某一步碰到它里面的节点才自动展开。足迹的图例里「可见、读取、写入 × 过往步骤、当前步骤」六格都可以点掉，点掉的那类节点不再跟踪：从画布上去掉并重新适配，折叠组和层的计数也不算它们，只有还包含跟踪节点的上级保留；点掉的格写进地址。悬停节点显示摘要，内容随节点的类型和属性而不同。
- 点开节点在右侧栏查看详情。侧栏可以并排显示两种内容：「第 N 步中出现的」是 agent 那次调用实际拿到的（先给出工具的原始输出，再按查询的时间窗画指标、列出返回的日志和调用链、标出读到的文件行，改文件的一步显示改前改后的差异）；「全部」是这个节点整段运行的数据，图上标出当前步骤的时刻和 agent 查过的时间窗。日志带调用栈的可以展开，栈帧里的文件能跳到代码层的节点；点代码节点会列出调用栈经过它的日志。侧栏和轨迹栏都可以拖动调宽，也都可以铺满画布，但同时只有一栏铺满；宽度记在浏览器里。
- 轨迹栏可以收成一条窄边。画布可以缩放：角上的按钮缩小、放大、恢复原始大小或缩放到适合窗口，按住 Ctrl 或 ⌘ 滚动滚轮也能缩放；在空白处按住左键拖动可以平移；缩小后，按宽度换行的层会铺到更宽的范围。页头的按钮进入全屏，全屏时页头只留控件。缩放和全屏都不写进地址。
- 一帧的变化分三拍：先淡出要消失或要移动的边，再移动节点（光标随 agent 的注意力滑到新节点，画布跟着滚动），最后在新位置显示边。
- 步骤、视图、隐藏的层、收起的节点和打开的节点都写在地址里。各层按画法（`tree`、`graph`、`groups`）在 `src/components/replay/layout.ts` 里登记，接入新的评测基准只需要准备数据。

对照由哪些 block 组成、按什么顺序排列，由各评测基准自己配置（见下文 `blocks`）。前端在 `src/components/comparison/blocks.ts` 里按配置找到对应的组件；新的题型只需要新增一个 block，并写进配置。

研究报告在中台起草、预览并复核，发布仍然是提交文件：草稿在浏览器里按构建时的同一套插件编译预览，勾完设置里的复核前检查项后提交复核，达到设置要求的同意人数后，下载文件提交到 `content/reports/<目录名>/`，对外站点下次构建时显示。报告可以用 `<RunCard run="…" />` 和 `<RunNumber run="…" field="steps" />` 引用运行。

对外站点只显示每个评测基准已发布的版本：排行榜上的组合、简介和运行示例。在中台起草下一版、发布后，对外站点即改为显示它；被替换的版本可以再次发布以恢复。演示环境里，中台对发布记录、成员和设置的修改都只保存在浏览器内存里，重新加载页面后回到初始状态：发布记录回到数据目录里记录的版本，成员和设置回到演示的初始值。

## 轨迹校验

mock 轨迹符合 ATIF-v1.8。可以把轨迹导出后用 Harbor 自带的校验器检查：

```bash
uv run python -m harbor.utils.trajectory_validator path/to/trajectory.json
```

## 数据

演示数据在各自的 `benchmark.json` 中写明 `"demo": true`。排行榜、目录和基准页根据接口返回的标记展示「演示数据」。换成实测记录时移除这个字段。多指标榜单的模拟数据仍由 `scoring.simulated` 单独标明。

站点展示的评测记录都是静态文件。目录、索引和发布记录在 `public/data/` 下，运行详情、轨迹和任务文件也可以放在 Hugging Face 上（见下文）。构建不复制 `public/data/`，以免每次都复制大体积的评测数据。`npx vite preview` 直接从 `public/data/` 提供站点 `data/` 下的文件，发布到 GitHub Pages 时由工作流把它复制进构建结果。mock 服务端启动时读入目录和索引，运行详情、轨迹和任务文件在第一次被请求时才读取。

```
public/data/
  catalog.json                          环节、厂商、模型、框架，以及评测基准的目录名和顺序
  members.json                          中台打开时的成员；演示中的改动只在内存里，刷新后还原
  settings.json                         中台打开时的设置
  reports.json                          中台打开时的报告草稿，其中引用的运行都在 runs.json 里
  benchmarks/<评测基准>/
    benchmark.json                      名称、版本、所属环节、指标、时间线规则、评分规则、各页面的 block 配置、标注类别、世界分层
    tasks.json                          每道任务：说明、检查项、文件清单、版本历史、验证运行
    tasks/<任务>/…                      任务的 Harbor 目录，文件原样存放（放在 Hugging Face 时，这里只留不公开的文件）
    tables/<任务>/…                     站点按表格读取、但格式读不了的任务文件的 Parquet 副本，路径与原文件相同，扩展名换成 .parquet
    runs.json                           每次运行的索引：组合、结果、得分、步数、成本、复核分类、未通过的检查
    runs/<运行>/run.json                运行的其余记录：输入、输出、评分、失败原因与复核（或放在 Hugging Face）
    runs/<运行>/trajectory.json         运行轨迹，ATIF-v1.8（或放在 Hugging Face）
    runs/<运行>/grading-evidence.json   公开评分证据（仅在启用 publicEvidence 时提供）
    runs/<运行>/annotations.json        标注模型给各步的标注：步骤、类别、标注者、时间、理由（声明了标注类别的评测基准才有）
    runs/<运行>/footprint.json          运行在世界上留下的足迹：各步碰到的节点、当时看到的内容，以及世界的变化（声明了世界分层的评测基准才有）
    runs/<运行>/signals.json            运行期间世界产生的指标、日志和调用链，与轨迹同一个时钟（回放侧栏显示指标、日志或调用链的评测基准才有）
    worlds/<任务>.json                  任务的世界：运行开始前各层的节点和边（声明了世界分层的评测基准才有，总在数据目录里）
    hunts.json                          轨迹分析：每次分析的问题、维度、探针与逐条判定
    releases.json                       已发布的各个版本，尚未发布时为空数组
```

### 数据格式

每种文件的格式在 `spec/data.tsp` 中声明，与接口共用同一套模型，例如运行的评分、输出和 ATIF 轨迹。`npm run gen` 由它生成两样东西：
- **JSON Schema**：`public/schema/data-files.json`，随站点发布在 `<站点>/schema/data-files.json`，供准备数据的人和工具使用。每种文件是其中 `$id` 为 `<模型名>.json` 的一份 schema，例如 `RunFile.json`。
- **mock 的类型**：mock 读文件时用的类型由它生成，不另写一份。

`npm run check:data` 按 schema 检查数据目录里的每个文件，再检查文件之间的引用：运行指向的任务、模型和框架是否存在，未通过的检查是否属于这道任务，轨迹的步数是否与索引一致，任务文件的大小是否与清单一致，轨迹分析和发布记录引用的运行是否存在，是否恰好有一个当前版本。它是 `npm run check` 的一部分。
- `npm run check:data -- <目录>` 检查另一个按同样结构组织的数据目录，适合在放进仓库或上传到 Hugging Face 之前先检查。
- 加上 `--hugging-face` 时，放在 Hugging Face 上的文件也逐个下载检查。遇到限流会按 `Retry-After` 等待后继续，所以可能要几分钟。

轨迹的每一步可以在 `extra.spans` 里记录这一步运行的 span，例如模型的一次回复、一条命令、一次工具调用，格式见 `spec/data.tsp` 的 `StepSpan`。名称、种类和属性都由数据给出，站点不预设任何标签。轨迹页的「调用链」把每个记录了时间的步骤画成一个 span，步骤里的 span 嵌在它下面；种类按出现的顺序配色，数值属性可以选作累计曲线和右列。

在 `runs.json` 的每条计入运行上提供 `resourceSample` 后，可以在基准介绍页或独立首页用 `<ResourceFrontier />` 显示成绩和平均消耗的关系。每条样本记录输入和输出 token 数、总耗时、智能体耗时、返回字节数、申请次数、访问次数和资源费用，字段见 [ResourceSample](spec/main.tsp)。耗时以秒为单位，其他数值需与 `run.json` 的记录一致。

图表只纳入已发布且计入运行都有样本的组合。每个点的成绩与排行榜一致，横轴取该组合的每次运行平均值。若另一个组合成绩至少同样好、消耗至多同样多，且其中一项严格更好，该点就不在前沿上。切换消耗指标时，页面地址用 `cost` 保留选择。

按评测基准变化的部分写在 `benchmark.json` 里：
- 如果主指标是按是否通过计算的通过率，可以设置 `binaryPassRate: true`，使用百分比指标并省略 `scoring`。计入统计的运行通过时得 1 分，其他结果得 0 分。每个组合在所有任务上的计入次数相同时，排行榜会标明该组合的统计口径，单次为 `pass@1`，多次为 `avg@N`。各组合的次数可以不同。
- 在 `run.json` 的 `metrics.resources` 里记录工具调用、授权清单、返回字节数和费用总计，完整运行的详情页就会提供资源消耗视图。若申请资源对应轨迹中的某种工具，在 `benchmark.json` 顶层声明 `resourceRequest`，例如 `{"tool":"read_file","nameArgument":"path"}`。页面会显示申请次数，数据检查也会核对每项带 `step` 的授权是否对应这一步的工具名和参数。
- `blocks` 写明可配置的页面各用哪些 block、按什么顺序：
  - `leaderboard` 指定多指标排行榜的指标、组件和排序方向，计算方式由 `scoring` 声明。见[评分和排行榜配置](spec/scoring.md)。
  - `comparison` 是任务的运行对照，中台的任务页和对外的运行记录页共用，可选 `fileChanges`、`checks`、`reply`、`performance`、`decisions`、`resources`、`trajectory`。`resources` 对比各次运行的消耗，展开一行可查看费用、访问次数等明细。
  - `runOutput` 是运行详情的「输出」，可选 `fileChanges`、`reply`、`performance`、`decisions`。可用 `initialRunTab` 选择默认打开的标签页。
  - 只发布任务输入和评分时，设置 `resultsOnly: true`、`initialRunTab: "grading"`、`runOutput: []`、`comparison: ["checks"]`，省略标注类别。把 `run.json` 中的 `output` 写为 `{"artifacts":[]}`，省略回放链接和决策。静态目录里的文件都能直接下载，发布前应移除轨迹、私有输出和其他未公开的文件。
  - 对完整记录启用 `publicEvidence: true` 后，每次运行需单独提供可公开的 `grading-evidence.json`。评分和失败原因页按需读取其中的失败请求、影响和部署错误。请求组可以关联多个检查项，公开接口只读取已发布运行的证据文件。中台归档和 `run.json` 内的 `gradingEvidence` 继续供中台使用。
  - 启用 `previewTaskFiles: true` 后，运行输入里的任务文件链接会在当前页打开文件浏览器。默认仍跳转到任务文件页。
  - `replayPanel` 是回放的节点侧栏，见下文「回放」。
  - `initialReplayView` 选择从运行详情进入回放时的视图，默认为足迹（`footprint`）。也可选全局（`global`）或舞台（`stage`）。从这里进入舞台时会同时打开轨迹。
  - `constructionMonitor: true` 在中台开启构造看板。静态站从同目录的 `construction.json` 读取一次快照，格式见 `spec/data.tsp` 的 `ConstructionMonitorFile`。看板的每次运行在 `details` 中按运行编号索引，日志按尝试编号索引，事件编号从 1 开始递增。提交文件可用 `submission.eventIndex` 关联到具体步骤。接入实时服务时，由服务在 `ConsoleBenchmark` 中返回 `constructionMonitor: "live"` 开启轮询。
- `tasks.json` 中的 `construction` 可提供完整构造矩阵，或按 `spec/console/construction-archive.tsp` 提供归档的提交、缺陷分组和流量。归档版本按记录顺序显示，`kind` 为 `restoreOnly` 的版本在分组详情中单列。历史流量可标记 `historical: true`，不计入当前版本的覆盖情况。
- 任务的验证运行 `validations` 可附带 `evaluationId` 和 `archiveId`。在中台点版本号可查看完整版本和编号。版本历史由其他服务补全时，`revisionCount` 可记录版本总数，不能少于 `revisions` 已列出的版本数。
- 运行因超时结束时可将 `metrics.endReason` 记为 `timedOut`。未记录的 `output.submission`、`output.finalReply`、`output.patchUrl`、`input.harness.toolDefinitionsUrl` 和 `grading.codeUrl` 可以省略。未记录提交与提交了空改动分开显示。检查项没有源码或评分文件时可省略 `path`，提供了路径时必须能在任务文件清单中找到。
- 工具输出被截断时，可在 ATIF 观测结果的 `extra` 中记录 `truncated: true`。同时提供 `recorded_characters` 和 `model_visible_characters` 时，轨迹详情会显示记录的字符总数和模型收到的字符数。
- 中台的评分页可以逐条检查流量。完整评分用 `grading.traffic.classes[].inputs`，只有样例时可在 `run.json` 中提供 `trafficSamples`。请求可以附带参数和调用链（`calls`），各调用的 `source` 指向实际执行的源码范围。响应可以附带 HTTP 状态码，未记录响应时用 `recorded: false`。
- 运行还可以用 `gradingEvidence` 记录部署失败和失败请求。每组请求的 `checks` 列出关联的检查项编号，同一组可供多个检查项查看。`consequenceCheck` 指定 `consequences` 属于哪一项。中台按需读取这些记录，切换到流量视图时会保留原检查项。
- `annotationCategories` 声明标注模型使用的标注类别：编号、中英文名称、含义，以及严重程度（`error`、`warning`、`note`，决定高亮颜色）。声明之后，这个评测基准的每次运行都要有 `annotations.json`，空数组表示没有标出任何步骤。标注由模型生成，站点只负责展示；`npm run check:data` 会检查标注用的类别是否已声明、所标的步骤是否存在于轨迹中。
- `fileTagKinds` 声明任务文件的标签种类：编号、中英文名称和样式（`accent` 用信息色填底，`dashed` 是虚线框）。每道任务在 `tasks.json` 的 `fileTags` 里给自己的文件和目录打标签，例如 agent 要申请才能看到的数据；目录的标签也属于它里面的文件。任务文件页在被标的条目上显示标签，悬停显示说明；目录里只有部分条目被标时，目录上显示「部分」。
- `fileViews` 声明表格的读法：路径的 glob 规则对应一种视图，并写明视图读哪几列。`logs` 按时间、来源、级别、正文显示日志，展开一行显示其余各列，写了 `trace` 和 `traceFile` 时可以跳到这条日志所在的调用链；`traces` 按 span 列出，选定一条 traceId 后画成瀑布图。没有规则匹配的表格只有通用表格。
  - 任务文件在 `tasks.json` 里写了 `table` 时按表格显示：`table` 是评测基准目录下的一个 Parquet 文件，任务自己的 Parquet 文件就写它本身在 `tasks/` 下的路径，别的格式（例如 ClickHouse 的 native 导出）写它在 `tables/` 下的副本。目录树照原样列出原文件，文件头注明以 Parquet 表格显示。
  - 其他文件默认预览前 256 KiB 文本。需要完整显示的文本可写 `content: "fullText"`，文件大小上限为 2 MiB。二进制文件写 `content: "binary"`，页面提供原文件下载。这两种模式都沿用文件原有的公开范围。
  - mock 用 hyparquet 按字节范围读 Parquet，只读一页需要的行组；按条件筛选时先读被筛的列，再读命中的行所在的行组。本地和 Hugging Face 都支持范围请求，所以几百 MB 的表也不用整个下载。
  - 世界节点可以写 `taskFile`，指向任务里存着它的数据的文件，回放侧栏给出「在任务文件中打开」。
- `worldLayers` 声明回放用的世界分层：编号、中英文名称和画法，顺序就是回放里自上而下的顺序。层的数量和含义由评测基准自己定，画法有三种：
  - `tree` 按父子嵌套，层数不限，例如目录、文件、类和方法；一列只在顶层子节点之间换列，文件和它的函数总在一起。同一层里的其他边，例如函数之间的调用，画在它连接的两个节点之间。
  - `graph` 是有向图，例如模块导入、服务调用；父节点画成框，框住它的子节点，例如包框住它的模块。
  - `groups` 把节点画在父节点的框里，例如主机上的 pod、测试文件里的用例，只嵌套一级。

  一层可以用 `statuses` 给节点的状态起自己的名字，例如测试层把 `down` 叫作「失败」；没起名的状态沿用回放的「降级」「中断」。写了 `drawnWhole: true` 的层在「足迹」视图里也整层画出，例如运行要对照的参考。

  声明之后，每道任务都要有 `worlds/<任务>.json`，每次运行都要有 `footprint.json`；运行留不下各层能画的东西的任务在 `tasks.json` 里写 `withoutWorld: true`，它没有世界，它的运行也没有足迹和回放。两者都由离线的映射程序从环境和轨迹生成，站点只负责回放：
  - 节点的编号写成 `<类型>:<路径>`，例如 `file:config/payment.yaml`、`svc:payment`、`pod:payment-7d9f4-x2k`、`sym:src/ledger/report/table.py::render_table`，映射程序从工具调用的参数就能写出它碰到的节点；
  - 两端在不同层的边就是层与层的关联，例如配置文件到服务、服务到它的 pod；
  - 足迹里的 `touches` 记录每一步碰到的节点和方式（`seen` 只在输出里出现、`read` 读取、`write` 修改），`events` 记录世界的变化（增删节点和边、改变状态、属性或文件内容），由工具调用引起的写明调用的编号。
  - `calls` 记录工具调用的舞台场景。`changesets` 单独记录文件变更，同一次调用可以在终端显示命令，在编辑器显示补丁。两者按 `step` 和 `toolCallId` 对应。只有提交快照时，变更集只写步骤，不猜测调用编号。
  - 文件变更事件可用 `observedAt` 记录观察时间，用 `alignment` 说明定位依据。内容匹配（`content`）能定位到具体步骤。仅在快照（`snapshot`）或交付文件（`delivery`）中发现的变更仍更新文件和行号，但不把展示步骤标成写入步骤。省略该字段时沿用原有的逐步记录方式。
  - [终端映射约定](spec/replay.tsp)适用于所有框架。转换时按步骤和 `source_call_id` 将返回值关联到 `tool_call_id`。缺少编号时只在该步只有一个调用且归属明确时关联。保留 ATIF 原文，舞台只读取映射后的字段。
    - 每个调用最多对应一个 `StageCall`。终端场景用 `TerminalScene` 记录第一条命令，后续命令按返回顺序写入 `following`，每条都遵循 `TerminalCommand`。只有一条时省略 `following`。
    - `command` 是完整命令，`language` 指定高亮语言，`session` 标识会话。`output` 只放该步返回的文本，去掉已识别的工具包装，保留输出本身的换行和 JSON。无法可靠拆开时保留外层调用和返回文本。只在有记录时写入 `exitCode` 和以秒为单位的 `durationSeconds`。
    - 异步调用按会话或任务编号关联，在结果实际返回的步骤记录输出。仍在运行时写 `status: pending`，可带部分输出。没有记录到结果时写 `status: missing` 和空字符串。已有返回时省略状态，即使输出为空。缺少退出码时不推断执行成功。
  - 离线映射程序排好事件顺序后，可用 [changesetsOf](scripts/replayChanges.ts) 从初始世界和足迹生成 `changesets`。每次文件变更用从 0 开始的 `eventIndex` 指向原事件，和该事件之前的最近版本比较。`edits` 中的 `oldStart`、`newStart` 从 1 开始，`removed`、`added` 分别是删除和新增的行数。增删文件时缺失的一侧按空文件处理。缺少必要文本时不生成差异，状态标注也不当作文件修改。旧记录仍可省略 `changesets`。
  - 一次触及的 `view` 写明这次调用让 agent 看到了节点的哪一部分：查询的时间窗、返回的指标、日志条目和调用链，或文件的哪几行。回放的侧栏据此并排显示「第 N 步中出现的」和「全部」。
  - `signals.json` 是运行期间世界产生的数据，只有侧栏配置了 `metrics`、`logs` 或 `traces` 的评测基准才有，其余评测基准的回放没有这类数据：每个节点的指标序列（起始时间、间隔和取值）、日志（可带调用栈，栈帧指向代码层的文件节点）和调用链的 span。时间与轨迹的步骤是同一个时钟，回放在图上标出当前步骤的时刻。文件节点的 `content` 是文件内容；文件的一部分，例如函数，也可以带上自己的文本，侧栏按它在文件里的位置标行号。
  - `blocks.replayPanel` 写明节点侧栏由哪些部分组成、按什么顺序：`record`、`content`、`metrics`、`logs`、`traces`、`touches`、`events`、`edges`。
  - `npm run check:data` 会检查节点所在的层是否已声明、父节点是否在同一层、边的两端是否存在，足迹引用的步骤和调用是否在轨迹里、碰到的节点在那一步是否存在。

接入真实数据时注意：
- **只记录事实，汇总由服务端计算。** 排行榜默认取各组合计入运行的 `score` 均值。配置 `scoring` 后，以其中的主指标决定成绩。成本按 `costCurrency` 记录，均值只计有记录的运行。任务数、通过率、各类计数也都从 `runs.json` 和 `tasks.json` 算出，不另存汇总值。
- **记录里没有的不写。** 运行的成本、开始和结束时间、时长与输出 token 数都可以省略，站点在相应位置显示「—」或不显示这一项；成本的均值只算记录了成本的运行。
- **文件全部公开。** 仓库是公开的，`public/` 下的文件发布后任何人都能直接下载，包括中台才显示的参考解法、参考答案和复核结论。不能公开的数据不要放进来。
- **控制体积。** GitHub 拒收超过 100 MiB 的单个文件，Pages 站点总共不超过 1 GB。现有占位数据在仓库里约 5 MB，放在 Hugging Face 上的约 43 MB。
- **先检查再发布。** mock 读文件时不逐项校验，格式由 `npm run check:data` 把关；`npm run dev` 和 `npm run mock` 另外按接口检查每个响应，数据有误时相应的请求返回 500 并写明哪一项不合规。

### 放在 Hugging Face 上的记录

评测基准的 `benchmark.json` 写明 `huggingFace`（数据集仓库、提交号、仓库内的目录）时，它的 `runs/`、`tasks/` 和 `tables/` 按同样的结构放在那个目录下，不在 `public/data/` 里。读者打开某次运行或某个任务文件时，浏览器才从 Hugging Face 取那一个文件。运行详情和任务文件页会注明记录存放在 Hugging Face，并链接到对应的目录。
- 用提交号而不是分支名，记录就固定在那个版本，链接也不会随仓库更新而变。更新数据时上传新的提交，再改 `benchmark.json` 里的提交号。
- 参考解法和参考答案这类不公开的文件不上传，仍留在 `public/data/` 的任务目录里，只供中台读取。
- 数据集仓库必须公开：静态站点里放不了访问令牌，私有或受限的仓库读不到。
- 读者访问不了 huggingface.co 时，接口对需要这些记录的请求返回 502，并给出记录在 Hugging Face 上的页面。页面在原本显示记录的位置说明读取不到，并给出链接；评测基准页和运行记录页的其余部分照常显示。匿名访问时，每个 IP 每 5 分钟最多下载 3,000 个文件。
- 现在 Bench A、B、C 的运行与任务文件放在 [PolarBear2026/agent-eval-demo](https://huggingface.co/datasets/PolarBear2026/agent-eval-demo)，Bench D 和 Bench E 全部在仓库里。

## 接入新的评测基准

站点没有后端：mock 服务端运行在浏览器的 service worker 里，直接读站点 `data/` 下的文件。接入一个评测基准只需要准备数据，不用改代码；数据检查通过后，本地运行 `npm run dev` 就能查看，推送到 main 就会发布。

1. **准备数据。** 在 `public/data/catalog.json` 的 `benchmarks` 里加上评测基准的目录名，运行用到的模型和框架也要在其中登记，模型指明它的厂商；厂商写明品牌色，有标识的把单色 SVG 放在 `public/vendors/` 下并写明路径；再按上文「数据」一节的目录结构准备 `benchmarks/<评测基准>/` 下的文件。`hunts.json` 可以是空数组。尚未发布的基准可把 `releases.json` 写成空数组，中台仍可查看评测记录，公开接口不列出此基准。已有发布记录时必须恰好有一个当前版本。静态站会发布整个数据目录，未发布状态不能保护私有数据。每种文件的格式在 `spec/data.tsp` 中声明，也可以对照 `npm run gen` 生成的 JSON Schema `public/schema/data-files.json`。运行和任务文件多时可以放在 Hugging Face 上，见上文。
2. **写介绍页。** 在 `content/benchmarks/<评测基准>/` 下放 `zh-CN.mdx` 和 `en.mdx`，对外站点的评测基准页以它为正文。需要单独编排宣传内容时，另在 `landing/` 下写[独立首页](#编排独立首页)。
3. **需要回放时**，在 `benchmark.json` 里声明 `worldLayers` 和 `blocks.replayPanel`，再用自己的离线程序生成每道任务的 `worlds/<任务>.json` 和每次运行的 `footprint.json`；侧栏显示指标、日志或调用链时，每次运行还要有 `signals.json`。下面的 Bench E 生成程序是一个完整的例子。
4. **检查。** 运行 `npm run check:data`；放在 Hugging Face 上的数据用 `npm run check:data -- --hugging-face` 一并检查。
5. **查看与发布。** `npm run dev` 在本地查看；推送到 main 后由 GitHub Actions 发布到 GitHub Pages。部署到别处时，用 `npm run build -- --base=/<路径>/` 构建，把 `dist/index.html` 复制为 `dist/404.html`（站内的深层地址才能直接打开），把 `public/data/` 复制为 `dist/data/`，再用任意静态服务器托管 `dist/`。service worker 只能在 HTTPS 或 localhost 下运行。

只有这几种情况需要改代码：
- 新的单次运行指标、聚合方法或页面 block 在各自的登记表中扩展，类型约定见[评分和排行榜配置](spec/scoring.md)。
- 新的层画法：在 `src/components/replay/layout.ts` 的 `LAYER_LAYOUTS` 里登记一个布局函数。
- 接入真实的后端：后端按 `spec/` 生成的 OpenAPI 实现同样的接口，站点代码不用改；目前构建总会启动 mock，切换到真实后端的开关还没有做。

### 示例：Bench E 的生成程序

`examples/bench-e/make_bench_e.py` 生成 Bench E 的全部数据，可以作为离线映射程序的参考。程序里只写了一份场景：代码仓库的初始文件，以及每次运行按顺序发出的工具调用。其余内容都由它推出：
- 每一步的世界从当时的文件解析得到：用 `ast` 找出类和函数及其行号、函数之间的调用和包之间的导入；测试用例的状态取自最近一次运行测试的结果。一步的事件就是这一步前后两个世界的差别。
- 工具的输出按调用实际执行：读文件给出带行号的内容，搜索给出匹配的行，运行测试就在那一步的文件上运行 pytest。足迹按输出记下每一步碰到的文件、函数、模块和测试用例。
- 评分在提交的文件上运行隐藏检查。

程序需要 Python 3.12 以上和 pytest。在仓库根目录运行：

```bash
python3 -I examples/bench-e/make_bench_e.py public/data .scratch/bench-e
```

第一个参数是数据目录，第二个是运行测试用的工作目录。程序会重写 `public/data/benchmarks/bench-e/`；结果是确定的，重复运行不会产生改动。
