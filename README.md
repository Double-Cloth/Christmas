# 星落圣诞夜

一个可以离线观看和互动的三维圣诞故事。播放主片，跟随雪兔找到松果，看冷杉长成、亮灯和收下礼物。也可以直接从树下开始，拆开三只礼盒，完成三个互动后查看归家尾声。

[在线体验](https://double-cloth.github.io/Christmas/) · [已发布版本](https://github.com/Double-Cloth/Christmas/releases) · [操作指南](docs/查看指南.md) · [配置手册](docs/README.md)

![三维雪夜中的圣诞树、伙伴与三只礼盒](src/stills/tree.webp)

## 选择交付方式

| 版本 | 本地构建产物 | 运行条件 |
| --- | --- | --- |
| Windows 分享版 | `release/星落圣诞夜.exe` | Windows x64，.NET Framework 4.8，已安装 Edge 或 Chrome |
| Windows 完整版 | `release/星落圣诞夜-完整版.exe` | Windows x64，随包提供 Electron 运行时 |
| 离线网页 | `dist/` | 解压完整目录后用现代浏览器打开 `index.html`，也可部署到静态服务器 |

**日常分享优先选分享版。** 只需发送一个 EXE，收件人无需安装 Node.js。分享版把网页和字体解压至独立临时目录，以应用窗口运行，关闭后清理。完整版适用于缺少上述浏览器的设备。两个版本均未签名，请从可信来源获取。已发布版本的功能以对应发布说明为准。

完整三维体验需要 WebGL 2。图形设备初始化失败时自动打开离线图册，保留分镜播放、声音、祝福与三盒选礼。图册以静帧展示礼物，不提供自由运镜和三维机关操作。

## 从源码启动

使用 Node.js 26.13.0 和 npm，与仓库的自动检查环境保持一致。第一次安装依赖和构建完整版时可能需要联网。

```powershell
npm ci
npm run dev
```

在浏览器打开终端显示的本地地址。源码入口需要开发服务器。希望直接双击 HTML 时，先运行 `npm run build`，再打开 `dist/index.html`。

## 设置礼物与祝福

修改 [src/settings.js](src/settings.js) 中的 `settings` 对象。保存后在开发页预览，确认后重新打包，已有 EXE 和 ZIP 不会自动更新。

### giftSelection

默认值如下，保留外层 `settings` 和其他字段，替换这一段即可。

```js
giftSelection: {
  pool: null,
  fixed: {},
  seed: null,
},
```

| 字段 | 含义 |
| --- | --- |
| `pool` | 优先候选列表。`null`、空数组或无有效 ID 时使用全部六款，重复 ID 只计一次 |
| `fixed` | 按 `green`（松绿）、`ivory`（象牙白）、`red`（酒红）顺序锁定盒位，允许指定池外礼物 |
| `seed` | `null` 表示每轮随机。安全整数（含 `0`）可在相同配置下复现内容与盒位 |

**每轮始终是三款不同的礼物。** 先锁定有效盒位，发生冲突时只保留顺序靠前的盒位。再从候选池中无放回抽取尚未使用的款式。候选不足时从全部剩余款式随机补齐，最后随机分配给空盒位。

| ID | 礼物 | 三维模式下的核心操作 |
| --- | --- | --- |
| `camera` | 即时成像相机 | 按快门拍合影 |
| `cleats` | 足球鞋 | 点足球或鞋射门 |
| `train` | 蒸汽小火车 | 点车头发车 |
| `musicBox` | 八音盒 | 点按或拖动发条 |
| `letter` | 纸雕小屋与回信 | 轻敲门环 |
| `whale` | 蓝鲸潮汐台 | 点按或转动月盘 |

以下示例分别使用，每次选择其中一行。

```js
// 一份相机，另外两份从其余五款中随机抽取
giftSelection: { pool: ['camera'], fixed: {}, seed: null },

// 白盒放回信，另外两个盒子随机分配火车和蓝鲸
giftSelection: { pool: ['train', 'whale'], fixed: { ivory: 'letter' }, seed: 0 },

// 完全固定三只礼盒
giftSelection: { pool: null, fixed: { green: 'train', ivory: 'musicBox', red: 'letter' }, seed: null },
```

### 其他常用设置

- `captions` 管理祝福、提示和署名。发送前请检查 `letter`、`photo`、`finale` 和 `welcome`。`hints` 管理开盒后的操作提示。
- `quality` 默认为 `'auto'`，按持续帧耗时调整细节。低端设备可设为 `'low'`。
- `music.enabled` 控制默认开关，`music.volume` 控制音量，默认值为 `0.33`。首次用户操作后申请播放权限。
- `playback` 控制不同演出的速度。默认主片约 112 秒，星愿 18 秒，归家尾声 14.5 秒。入场运镜另计。

更多配置和参数含义见[配置手册](docs/README.md)。

## 构建与常用命令

在项目根目录执行。两个 EXE 的打包命令均在 Windows x64 环境下运行。

| 命令 | 用途 |
| --- | --- |
| `npm ci` | 按锁文件全新安装依赖 |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm test` | 运行全部 Node.js 测试 |
| `node --test tests/story.test.js` | 单独检查选礼、播放与轮次 |
| `npm run build` | 生成离线网页和许可证文件 |
| `npm run preview` | 通过本机 HTTP 服务预览已构建网页 |
| `npm run dist:win` | 先构建网页，再生成轻量分享版 |
| `npm run dist:win:full` | 先构建网页，再生成 Electron 完整版 |
| `npm run package:win` | 只打包现有 `dist/` 为分享版 |
| `npm run package:win:full` | 只打包现有 `dist/` 为完整版 |

分享版打包使用 Windows PowerShell 与 .NET Framework 自带的 `csc.exe`。若要同时构建两个版本，可运行 `npm run dist:win` 后接 `npm run package:win:full`，让两个版本共用同一份网页。

## 性能与兼容性

```powershell
# 固定流畅档
& ".\release\星落圣诞夜.exe" --low

# 直接打开不需要 WebGL 的图册
& ".\release\星落圣诞夜.exe" --album
```

完整版支持相同参数。网页可在地址末尾添加 `?quality=low` 或 `#album`。如果播放时显卡重置，程序会暂停等待恢复，长时间未恢复时可以选择重新进入图册。

## 维护与许可

- [开发复核](docs/复核方法.md)介绍定帧、性能采样和异常恢复测试。
- [构建与发布](docs/自动发布.md)介绍产物校验、GitHub Pages 和 Release 发布流程。
- 项目代码采用 [MIT License](LICENSE)。字体、Three.js 和 Electron 各自保留原有许可，详见[第三方资源说明](public/licenses/说明.txt)。
