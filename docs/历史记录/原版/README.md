# 星落圣诞夜

雪停之前，有人把远处那间亮着灯的木屋，藏进了树上的一颗玻璃球里。

## 打开礼物

- **Windows 便携版**　直接双击 `release/星落圣诞夜.exe`。赠送时只需复制这一个文件。程序会自动在系统临时目录展开运行时，首次启动需稍等片刻，退出时自行清理。无需安装 Node.js、手动解压或启动服务器。
- **网页版**　用启用硬件加速并支持 WebGL 2 的浏览器打开 `dist/index.html`。复制时请保留整个 `dist` 目录，也可把 `output/星落圣诞夜-网页版.zip` 解压到一个空目录，再打开其中的 `index.html`。上传到静态站点时同样保留目录层级。
- **随附图片**　`output/screenshots` 是浏览器实机截图，`output/wallpapers` 是从同一场景直出的无字横竖壁纸。验收对照图位于 `output/review`。

网页和桌面版运行时都使用包内资源。程序未签名，Windows 可能提示发布者未知。请核对来源和 [本次验收记录](验收记录.md) 中的校验值。目标平台为 Windows 10/11 x64，本次实际测试系统为 Windows 11。

## 两个小秘密

点亮树顶的金星，星火会落到礼物之间，再沿铜线一点点回到星尖。音乐初始关闭，先点右下角的音符，可以听到八音盒和星火抵达时的风铃。

轻触左下方藏着木屋的玻璃球，等四格小窗亮起。拖动可从侧面观察屋檐，点空白处或按 `Esc` 回到先前的视角。树上另外四颗有雪花刻纹的球，各藏着一句祝福。

| 操作 | 鼠标或触屏 | 键盘 |
| --- | --- | --- |
| 环绕和俯仰 | 按住左键或单指拖动 | 方向键 |
| 远近 | 滚轮或双指捏合 | `+`、`-` |
| 许愿 | 点击或轻触金星 | 画布有焦点时按 `Enter` |
| 恢复首屏 | 中间的回转箭头 | 画布有焦点时按 `Home` |
| 退出特写或祝福 | 点画面空白处 | `Esc` |
| 切换全屏 | 右下角全屏图标 | `F11`，桌面版在特写或祝福关闭后可再按 `Esc` 退出全屏 |

`Tab` 可聚焦三个按钮。系统启用“减少动态效果”时，停止自动环绕和风雪移动，特写直接切换，星愿保留柔和的光色变化和字幕。

## 从源码构建

本次使用 Windows x64、Node.js 26.13.0、npm 12.1.0。版本由 `package-lock.json` 锁定。初次安装与打包需要下载依赖和 Electron 构建工具，或准备好对应缓存。在项目根目录运行以下命令。

```powershell
npm ci
npm test
npm run dev
```

开发预览地址以终端输出为准。结束预览后，可按需要运行以下命令。

| 命令 | 结果 |
| --- | --- |
| `npm run build` | 在 `dist/` 生成相对路径网页，脚本可从本地文件直接加载 |
| `npm run preview` | 本地预览已构建的网页 |
| `npm run dist:win` | 先构建网页，再以 electron-builder 的 `portable` 目标生成 `release/星落圣诞夜.exe` |

`release/win-unpacked/` 和构建日志仅供开发检查。Git 只跟踪源码、锁文件、测试、项目资源和文档，构建物与验收图片单独提供。

## 个性化

修改 [src/settings.js](../../../src/settings.js) 后重新构建。若要更新赠送用的 EXE，请运行 `npm run dist:win`。

| 字段 | 用途 |
| --- | --- |
| `captions` | 许愿、纪念球、四条祝福及横屏和触屏提示。离线字体包含原稿所用汉字，新增字会回退到本机可用字体 |
| `palette` | 午夜蓝、冷杉绿、香槟金、酒红、雪白和字幕象牙白，使用十六进制 sRGB 色值 |
| `light` | 月光、天光、微灯、窗光、金星与 Bloom 的相对强度，初值均为 1 |
| `snow` | 远、中、近三层的雪花数量 |
| `music` | `enabled` 默认为 `false`，`volume` 建议在 0 至 1 之间。开启默认播放时会等第一次用户操作再启动音频 |
| `seed` | 固定枝叶与次要细节的分布。更换后应重做几何测试和多角度审片 |

## 场景结构

- [layout.js](../../../src/layout.js)、[branches.js](../../../src/branches.js) 和 [fir.js](../../../src/fir.js) 生成 13 组错位主枝、细枝、几何针叶与枝面碎雪。挂点、避让、树梢受光和交互拾取取自同一组空间数据。
- [materials.js](../../../src/materials.js)、[ornaments.js](../../../src/ornaments.js) 和 [keepsake.js](../../../src/keepsake.js) 区分金属、漆面、绒布、玻璃和冰晶。[cabin.js](../../../src/cabin.js) 用相同的建模函数搭出远屋与球内小屋。
- [clearing.js](../../../src/clearing.js)、[forest.js](../../../src/forest.js)、[gifts.js](../../../src/gifts.js) 和 [snow.js](../../../src/snow.js) 管理地形、远林、礼物、落针与风雪。[illumination.js](../../../src/illumination.js) 按弧长驱动星愿，以局部受光和三维光照网格代替大量动态点光。
- [shadows.js](../../../src/shadows.js) 预计算两组遮挡。[film.js](../../../src/film.js) 在线性空间处理光照、景深和高亮部分的柔光，再做色调映射和屏幕输出。弱设备降低远景、阴影、后期采样和像素比，保留球内模型。
- [camera.js](../../../src/camera.js)、[picking.js](../../../src/picking.js)、[controls.js](../../../src/controls.js) 和 [music.js](../../../src/music.js) 协调轨道镜头、三维拾取、字幕和 Web Audio。桌面窗口通过 [desktop/main.cjs](../../../desktop/main.cjs) 从本地加载同一个构建结果。

模型、程序纹理、反射、旋律和音效由项目生成。离线字体使用 Noto Serif SC 和 Noto Sans SC 的子集。字体、Three.js 和 Electron 的来源与许可见 [授权说明](../../../public/licenses/说明.txt) 及同目录下的许可证。
