# Web Swatches · 网站灵感收藏

一本样布册式的网站灵感收藏页。封面是藏青色书布，每收藏一个网站，就多一条用它主色织成的布带；点开一条布带，其余布带缩成左边一列短标签，点开的那条留着全长当顶条，一页纸从它下面滑出来，放着录屏、截图、亮点、可以借鉴的地方和提示词。手机上纸页铺满屏幕，大图在上、文字在下，底下一排色块用来切换，换的时候顶条从左往右卷开。

## 文件

| 文件 | 内容 |
| --- | --- |
| `index.html` | 主页面：开屏绣字、软尺搜索、布带列表和左右分栏的阅读页 |
| `book.html` | 3D 样布册，点封面标签才加载 |
| `media/` | 示例数据的占位截图（`mock-*.jpg`）。真实收藏的录屏（`<id>.mp4`）、封面（`<id>-p.jpg`）和截图（`<id>-1..3.jpg`）也放这里，但只留在本地，不进仓库 |
| `mock/items.js` | 6 条虚构的示例收藏，在 claude.ai 之外打开时显示 |
| `tools/collect.mjs` | 收录脚本：打开网站、取主色和文字、录屏截图 |

## 数据

真实的收藏内容不在这个仓库里，存在 Claude artifact 的数据库（`items` 集合，按 `ts` 倒序），页面在 claude.ai 里通过 `window.claude.use('db')` 实时读取。

在 claude.ai 之外打开（本地或从 GitHub 下载）时没有这个数据库，页面会改读 `mock/items.js`，显示 6 条虚构的示例收藏，计数那一行写着"示例"。网站名都是编的，链接都指向 example.com。

每条收藏的字段：`id`、`title`、`url`、`kind`、`note`（亮点）、`use`（可以借鉴）、`tags`、`prompt`、`color`（`#rrggbb`）、`media`（`{type: "video" | "image", src: "media/…", poster?}`）、`added`（`YYYY-MM-DD`）、`ts`（毫秒）。

## 本地预览

直接双击 `index.html` 就能打开，看到的是示例数据。也可以起一个本地服务器：

```bash
python3 -m http.server 8765
```

然后打开 http://localhost:8765 。

## 收录一个网站

```bash
node tools/collect.mjs <网址> <id> --work <临时目录>
```

需要登录才能看的页面加 `--chrome`：它连本机 9333 端口上已登录的 Chrome，没有的话用 `COLLECT_CHROME_DIR` 指定的资料夹新开一个。开场动画长的网站加 `--settle 秒数`。

## 说明

- 开屏和标签上的 "Web Swatches" 是在 canvas 上按笔顺一针一针绣出来的，字形轮廓来自 Host Grotesk ExtraBold（SIL Open Font License），开屏的做法参考了 Woven Atlas。
- 点击、按键或滚动可以跳过开屏；带 `#条目` 的链接和"减少动态效果"设置下不播放。
