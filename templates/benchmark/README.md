# 单个评测基准的独立站

这个目录可以直接作为一个 GitHub 仓库的根目录。首页、品牌、导航和当前基准的公开记录都在本仓库中。题目浏览、运行记录、评分、同题对照、执行轨迹和排行榜由 `@aegis-bench/site` 提供。

## 本地开发

使用 Node.js 26。在有 `package.json` 的目录安装依赖并启动开发服务器。

```bash
npm ci
npm run dev
```

在浏览器打开 Vite 打印的地址。修改首页后会自动刷新。改过数据后请刷新页面，重新读取索引。

## 改首页

| 文件 | 用途 |
| --- | --- |
| `benchmark.config.ts` | 站名、图标、导航顺序、分享摘要、回到综合站的地址 |
| `landing/zh-CN.mdx`、`landing/en.mdx` | 每种语言的完整首页正文。只保留其中一份时，两种语言共用它 |
| `landing/example.json` | 示例组件使用的任务编号 `task` 和运行编号 `run`。换数据后同步修改，也可改成 `{}` |
| `components/` | 自己的 React 组件和样式，可从 MDX 导入 |
| `assets/` | 静态资源。地址相对于部署根目录，可通过 `import.meta.env.BASE_URL` 引用 |
| `data/` | 这个基准的公开数据与文件，详见下文 |
| `vendor/` | 固定版本的框架安装包，和锁文件一起提交 |

可以直接用 Markdown 写导语、论文链接和引用，也可以替换全部首屏。下面的写法用自定义组件展示轨迹，再列任务与排行榜。

```mdx
import { FeaturedTrajectory } from '../components/Showcase'
import example from './example.json'

<Hero title="我的评测基准" summary="说明智能体要完成的任务，以及如何判定成功。">
  <FeaturedTrajectory />
</Hero>

## 任务

<Tasks limit={4} />

## 同一道题的运行记录

<TaskRuns task={example.task} />

## 排行榜

<Leaderboard top={3} />
```

在 MDX 里可以直接放置 `Hero`、`Scene`、`Tasks`、`TaskRuns`、`Trajectory`、`Leaderboard`、`ResourceFrontier`、`RecentRuns`、`RunCard`、`RunNumber` 和 `Citation`。例如 `<Trajectory run={example.run} from={2} />` 从第 2 步起展示最多 5 步，点击任一步可打开完整轨迹。任务编号和运行编号分别来自 `tasks.json` 和 `runs.json`。

若运行索引提供了 `resourceSample`，可以用 `<ResourceFrontier />` 比较各组合的成绩与平均消耗。只有全部计入运行都提供了样本的组合才会出现在图中。

在 React 组件里从 `@aegis-bench/site` 导入数据组件。下面的首屏可以直接替代 `Hero`。

```tsx
import { Tasks, useCurrentBenchmark } from '@aegis-bench/site';

export function CustomHero() {
  const { name, summary } = useCurrentBenchmark();
  return (
    <section>
      <h1>{name}</h1>
      <p>{summary}</p>
      <Tasks limit={3} />
    </section>
  );
}
```

将它保存为 `components/CustomHero.tsx`，在 MDX 顶部加 `import { CustomHero } from '../components/CustomHero'`，再放置 `<CustomHero />`。如果想直接写 React 页面，可以在 `main.ts` 给 `startBenchmark` 传入各语言对应的组件。

## 改品牌与导航

`benchmark.config.ts` 的所有字段都可以省略。

- `name` 设置站名、默认标题和分享标题，默认取基准名。`description` 可按 `zh-CN` 和 `en` 分别设置分享摘要，默认取当前发布版本的简介。
- `logo` 是 `assets/` 下的相对路径，导航和浏览器标签页共用这个图标。
- `navigation` 按顺序列出 `home`、`runs`、`leaderboard`。可以隐藏任一标签，已经分享的地址仍然有效。
- `hubUrl` 可以是一个完整网址，也可以按语言配置。删掉该字段即可隐藏综合站入口。

## 换数据

先移走示例 `data/`，再放入自己准备好的**可公开**记录。最小目录结构如下，完整字段见 [数据格式](https://github.com/Lincyaw/aegis-bench-site/blob/main/spec/data.tsp)。

```text
data/
  catalog.json                         # benchmarks 只列一个 id，另含用到的环节、厂商、模型和框架
  benchmarks/<id>/
    benchmark.json                     # 基准元信息、指标和各页使用的内容块
    releases.json                      # 恰好一个 status 为 current 的版本
    tasks.json                         # 任务及其文件清单
    runs.json                          # 每条运行的模型、框架、任务和结果
    tasks/<task>/...                   # 公开的任务文件
    runs/<run>/run.json                # 输入、输出和评分
    runs/<run>/trajectory.json         # ATIF 执行轨迹
```

使用轨迹标注时提供 `runs/<run>/annotations.json`。表格的 Parquet 副本按文件清单放在 `tables/`。文件较大时可在 `benchmark.json` 中配置 `huggingFace`，固定数据集、提交号和目录，仓库只保留上述五个 JSON 索引。读者需能访问该公开数据集。

构建只选取当前版本列出的模型与框架组合，保留文件清单上的 `withheld` 标记并跳过文件本体。**公开仓库中的源码和数据也可被直接下载**。提交前请核对任务文件、输入输出、评分和轨迹中的原文。不要把密码、内部数据、参考答案或工作区导出放进仓库。发布时只上传 `dist/`。

## 部署与分享

在 GitHub 新建空仓库，把这个目录的内容连同 `.github/`、`vendor/` 和 `package-lock.json` 一起提交。在仓库的 **Settings → Pages → Source** 选择 **GitHub Actions**。推送到 `main` 或手动运行 **Benchmark Pages**，工作流会按部署路径构建并发布。

其他静态托管可用 `npm run build` 和 `npm run preview` 在根路径验证。如果站点挂在 `/my-benchmark/`，给两条命令传入相同的路径。

```bash
npm run build -- --base=/my-benchmark/
npm run preview -- --base=/my-benchmark/
```

首页在 `/`，任务与运行在 `/runs/`，文件在 `/tasks/`，排行榜在 `/leaderboard/`。英文地址加 `/en` 前缀。以上路径都相对于部署目录。打开一次运行，选中轨迹步骤后点导航栏的复制按钮，即可分享这个步骤。

要让综合站列出本项目，可在综合站添加 [独立站点登记文件](https://github.com/Lincyaw/aegis-bench-site#从综合站链接到独立仓库)。独立站可单独部署和升级。

## 更新框架

框架已随仓库打包，无需从综合站加载代码。要升级时，下载[最新模板](https://profile.aoyangfang.top/aegis-bench-site/downloads/benchmark-starter.zip)，只将新版 `vendor/` 下的安装包放到本仓库的 `vendor/`。用 `npm install ./vendor/<新版文件名>.tgz` 安装，运行 `npm run build` 验证，再一起提交新包、`package.json` 和 `package-lock.json`。原来的首页、配置和数据可以继续使用。
