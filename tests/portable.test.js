import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { architecture, payload } from '../scripts/portable.mjs'

function sample(){
  const data=Buffer.alloc(256)
  data.write('MZ')
  data.writeUInt32LE(128,60)
  data.write('PE',128)
  data.writeUInt16LE(0x14c,132)
  data.writeUInt16LE(0x10b,152)
  data.write('NullsoftInst',160)
  data.write('377abcaf271c',180,'hex')
  data.writeBigUInt64LE(24n,192)
  data.writeBigUInt64LE(8n,200)
  return data
}

test('区分 NSIS x86 引导与 x64 主程序，拒绝损坏和错配的 PE 头',()=>{
  const data=sample()
  assert.equal(architecture(data),'x86')
  data.writeUInt16LE(0x8664,132)
  assert.throws(()=>architecture(data),/架构/)
  data.writeUInt16LE(0x20b,152)
  assert.equal(architecture(data),'x64')
  data.writeUInt32LE(0xffffffff,60)
  assert.throws(()=>architecture(data),/PE/)
  assert.throws(()=>architecture(Buffer.alloc(0)),/文件头/)
})

test('只读取单文件内唯一完整的应用负载，拒绝截断、重复和伪造头',()=>{
  const data=sample()
  assert.deepEqual(payload(data),data.subarray(180,244))
  assert.throws(()=>payload(data.subarray(0,243)),/长度/)
  assert.throws(()=>payload(Buffer.concat([data,data])),/唯一/)
  data.write('!',160)
  assert.throws(()=>payload(data),/唯一/)
})

test('一键打包仍会构建网页，流水线只封装下载的网页并显式关闭自动发布',async()=>{
  const {scripts,build}=JSON.parse(await readFile('package.json','utf8'))
  assert.equal(scripts['dist:win'],'npm run build && npm run package:win')
  assert.equal(scripts['package:win'],'electron-builder --win portable --x64 --publish never')
  assert.equal(build.portable.artifactName,'星落圣诞夜.exe')
  assert.equal(build.appId,'studio.doublecloth.starfall')
  assert.equal(build.win.icon,'desktop/star.ico')
})
