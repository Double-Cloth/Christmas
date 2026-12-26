import { execFileSync } from 'node:child_process'
import { access, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

// 用 Windows 自带的 .NET Framework 编译窗口程序，ZIP 直接嵌入程序集的托管资源。
if(process.platform!=='win32')throw new Error('请在 Windows x64 上打包分享版')
const compiler=join(process.env.SystemRoot,'Microsoft.NET','Framework64','v4.0.30319','csc.exe')
const target=join('release','星落圣诞夜.exe')
await access('dist/index.html')
await access(compiler)
await mkdir('release',{recursive:true})
const temp=await mkdtemp(join('release','share-'))
const archive=join(temp,'site.zip')
try{
  const opts={windowsHide:true,stdio:'inherit'}
  const shell=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  execFileSync(shell,['-NoProfile','-NonInteractive','-Command',
    "$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; "+
    "[IO.Compression.ZipFile]::CreateFromDirectory('dist',$env:STARFALL_ZIP,[IO.Compression.CompressionLevel]::Optimal,$false,[Text.Encoding]::UTF8)"
  ],{...opts,env:{...process.env,STARFALL_ZIP:archive}})
  execFileSync(compiler,['/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001',
    '/reference:System.IO.Compression.dll','/reference:System.IO.Compression.FileSystem.dll',
    '/reference:System.Management.dll','/reference:System.Windows.Forms.dll',
    '/win32icon:'+join('desktop','star.ico'),'/resource:'+archive+',site.zip',
    '/out:'+target,join('desktop','Launcher.cs')],opts)
  const exe=await readFile(target)
  if(!exe.includes(await readFile(archive)))throw new Error('未找到完整的内嵌网页包')
  console.log(target+' · '+(exe.length/1e6).toFixed(2)+' MB')
}finally{
  await rm(temp,{recursive:true,force:true,maxRetries:3})
}
