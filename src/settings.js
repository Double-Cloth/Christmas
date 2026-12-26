// 修改文字时，若用了未收录的字，浏览器会逐字回退到系统字体。
export const settings = {
  // auto 按实际帧耗时调节，low 固定使用流畅档。
  quality: 'auto',
  // 每个实际播放秒对应的原片秒数。自由探索、用户输入和归家尾声独立计时。
  playback: { story: 80/112, wish: 14/18, character: .8, gift: .8, closing: .64 },
  giftSelection: {
    pool: null, // null 表示全部六种。优先从数组选取，不足时从其他款随机补齐
    fixed: {},  // 按 green、ivory、red 依次锁定，重复的礼物只保留第一处
    seed: null, // null 每轮随机。整数（含 0）可复现礼物及盒位
  },
  // 祝福都在这里。保留键名，单句建议 8～22 个汉字，写 \n 可指定换行。
  // '' 表示有意隐藏这句，不影响动作、礼物完成或后续文字。回信数组内的 '' 是空行。
  captions: {
    // 星愿结尾。
    wish: '今夜有暖光，来年有星河',
    // 纪念球特写（主片与探索共用）
    home: '有一盏灯，始终为你亮着',
    // 主片片尾
    finale: '愿这个冬天，有人陪你看雪，也有人懂你的欢喜',
    // 三份礼物收齐后的尾声
    welcome: '原来，所有礼物都在告诉你：你值得这世间所有的温柔',

    // 雪花刻纹祝福球 1～4，按键盘探索列表中的编号对应，每颗建议不超过 16 字。
    ornaments: [
      '愿你夜夜安眠，常有好梦',       // 11字
      '愿你念着的人，恰好也在想你',   // 13字
      '愿新的一年，装满值得期待的小事', // 15字
      '愿你走过风雪，依旧满心欢喜',   // 13字
    ],

    // 轻唤雪兔、松鼠、知更鸟、驯鹿后的回应。圣诞老人按摘帽、吹雪、敲盒（或指星）轮换。
    rabbit: '愿你每天，都有一点意料之外的开心',
    squirrel: '愿你收藏的每一件小事，都闪闪发亮',
    robin: '愿好消息，乘着风来找你',
    deer: '愿你走过的每一段路，都有温柔相伴',
    santa: [
      '圣诞快乐，你的心愿已经收到啦',
      '我为你吹落了满天星光与雪',
      '记得抬头看，今晚的星星属于你',
    ],

    // 完成快门、射门、发车、演奏、鲸跃后出现。回信直接写在纸上，不另加字幕。
    camera: '快门按下的瞬间，连同当时的光，都被替你留住啦',
    cleats: '一直有想奔赴的球场，也一直有人为你呐喊',
    train: '汽笛响起时，愿每一段远行，都通向更好的风景',
    musicBox: '旋律转动起来，连最平凡的日子，也会泛起微光',
    whale: '愿你眼里装得下整片星空，心里也游着自在的鲸',
    // 敲门后的回信。首行称呼，中间正文，末行落款。每项一行，也可用 \n 分行。
    // 纸面建议 6～9 行、每行 16 字以内。长信可展开滚动。整个 letter 设为 '' 隐藏。
    letter: [
      '亲爱的你，',
      '长街，素雪，檐下灯火。',
      '远去的列车载着风景，快门定格过风与光，',
      '风霜已过，这一年里，幸好有你经过。',
      '星河万里，清欢一寸，尽数予你。',
      '圣诞快乐！',
      '—— DC',
    ],

    // 相片翻到背面时的题字。建议每行 6～10 字，最多两行较清楚，\n 可分行。
    photo: '这一刻，大家都在',

    // 以下保留原操作提示键，分别用于桌面、触屏和主片结束时，建议 26 字以内。
    desktop: '拖动环绕 · 滚轮缩放 · 点击星星许愿',
    touch: '滑动环绕 · 双指缩放 · 轻触星星许愿',
    explore: '点一点小动物、礼物盒和树顶金星，看看还藏着什么。',
  },
  // 礼物展开后、操作前的提示。每款一句，建议不超过 20 字。
  hints: {
    camera: '按下快门，给大家拍张合影',
    cleats: '点足球射门，也可以点一只鞋选择射门脚',
    train: '点车头，发车啦',
    musicBox: '转一转金色发条',
    letter: '敲敲门，里面有人等你',
    whale: '转动月亮，让鲸跃出海面',
  },
  palette: {
    midnight: '#071426',
    fir: '#103d32',
    gold: '#e5c18b',
    claret: '#791f32',
    snow: '#e6eff8',
    ivory: '#fff1d9',
  },
  light: {
    moon: 1,
    sky: 1,
    bulbs: 1,
    windows: 1,
    star: 1,
    bloom: 1,
  },
  snow: { far: 4600, middle: 1900, near: 85 },
  // 默认希望播放背景音乐、环境声与互动拟音。首次操作时才向浏览器申请播放。
  music: { enabled: true, volume: 0.33 },
  seed: 25122026,
}

function invalidText(path) {
  if(import.meta.env?.DEV)console.warn('settings.'+path+' 缺少文字或格式无效，已跳过。')
}

// 在启动时核对一次，渲染时只读有效字符串。不能用 filter 压缩编号固定的球和动作台词。
export function prepareCaptions(source,warn=invalidText) {
  const copy={}
  for(const key of ['wish','home','finale','welcome','desktop','touch','explore',
    'rabbit','squirrel','robin','deer','camera','cleats','train','musicBox','whale','photo']){
    copy[key]=readText(source?.[key],'captions.'+key,warn)
  }
  for(const [key,count] of [['ornaments',4],['santa',3]]){
    const list=source?.[key]
    if(!Array.isArray(list)||list.length>count)warn('captions.'+key)
    copy[key]=Array.from({length:count},(_,i)=>Array.isArray(list)?
      readText(list[i],'captions.'+key+'['+i+']',warn):'')
  }
  const rows=source?.letter
  copy.letter=[]
  if(rows==='')return copy
  if(!Array.isArray(rows)||!rows.length)warn('captions.letter')
  else for(const [i,value] of rows.entries()){
    const line=readText(value,'captions.letter['+i+']',warn)
    if(line||value==='')copy.letter.push(...line.split('\n'))
  }
  if(!copy.letter.some(line=>line.trim()))copy.letter=[]
  return copy
}

function readText(value,path,warn) {
  if(typeof value==='string'&&(value===''||value.trim()))return value.replace(/\r\n?/g,'\n')
  warn(path)
  return ''
}

settings.captions=prepareCaptions(settings.captions)
settings.hints=Object.fromEntries(['camera','cleats','train','musicBox','letter','whale'].map(id=>
  [id,readText(settings.hints?.[id],'hints.'+id,invalidText)]))
