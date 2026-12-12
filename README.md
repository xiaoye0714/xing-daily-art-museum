# 性·每日美术馆

每天 20 幅开放版权名画的双语数字美术馆。

- 中文：https://xiaoye0714.github.io/xing-daily-art-museum/zh/
- English: https://xiaoye0714.github.io/xing-daily-art-museum/en/

## 每日发布

为每期选定一个能串起作品的策展主题。在 Obsidian 笔记首行写 `# 每日名画｜YYYY-MM-DD｜中文主题`，再另起一行写 `**英文主题** English edition theme`。网站的专题主标题、浏览器页签和专题入口显示对应语言的主题，日期和作品数量单独显示在主标题下方。

```powershell
npm run art:publish -- --date=YYYY-MM-DD --vault="C:\Users\liyeye\Desktop\ai\obsidian\飞牛共享库\codex记忆\项目\艺术家成长"
```

生成器会读取当天的 Obsidian 笔记和 `sources.json`，校验 20 幅作品与 20 项分析，更新双语专题页、作品页、搜索索引、首页入口和站点地图，然后通过 GitHub API 以单次原子提交发布。失败发生在上线前时，现有公网版本保持不变。

仅本地检查可运行：

```powershell
npm run art:build -- --date=YYYY-MM-DD --vault="C:\Users\liyeye\Desktop\ai\obsidian\飞牛共享库\codex记忆\项目\艺术家成长"
```
