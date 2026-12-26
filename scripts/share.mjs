import { execFileSync } from 'node:child_process'
import { access, copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import pkg from '../package.json' with { type: 'json' }

// 只在构建机上使用 PowerShell 和 MSVC。收件人的电脑无需 .NET 或 VC++ 可再发行组件。
if(process.platform!=='win32'||process.arch!=='x64')throw new Error('请在 Windows x64 上打包分享版')
const target=join('release','星落圣诞夜.exe')
const archive=join('release','星落圣诞夜-离线网页.zip')
const opts={windowsHide:true,stdio:'inherit'}
const vswhere=join(process.env['ProgramFiles(x86)'],'Microsoft Visual Studio','Installer','vswhere.exe')
await access('dist/index.html')
await mkdir('release',{recursive:true})
const temp=await mkdtemp(join('release','share-'))
try{
  // 生成跨平台路径的 UTF-8 ZIP，分享版和单独发布的离线包共用同一份字节。
  const shell=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const zip=join(temp,'site.zip')
  // 同一提交重跑时保持 ZIP 稳定，避免文件时间戳和枚举顺序影响续传。
  execFileSync(shell,['-NoProfile','-NonInteractive','-Command',String.raw`
    $ErrorActionPreference = 'Stop'
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $base = [IO.Path]::GetFullPath('dist') + '\'
    $paths = [IO.Directory]::GetFiles($base, '*', [IO.SearchOption]::AllDirectories)
    [Array]::Sort($paths, [StringComparer]::Ordinal)
    $zip = [IO.Compression.ZipFile]::Open($env:STARFALL_ZIP, 'Create', [Text.Encoding]::UTF8)
    try {
      foreach ($path in $paths) {
        $name = $path.Substring($base.Length).Replace('\','/')
        $entry = $zip.CreateEntry($name, 'Optimal')
        $entry.LastWriteTime = [DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
        $stream = $entry.Open()
        try {
          $bytes = [IO.File]::ReadAllBytes($path)
          $stream.Write($bytes, 0, $bytes.Length)
        } finally { $stream.Dispose() }
      }
    } finally { $zip.Dispose() }
  `],{...opts,env:{...process.env,STARFALL_ZIP:zip}})

  const vs=execFileSync(vswhere,['-latest','-products','*','-requires','Microsoft.VisualStudio.Component.VC.Tools.x86.x64',
    '-property','installationPath','-utf8'],{windowsHide:true,encoding:'utf8'}).trim()
  if(!vs)throw new Error('请安装 Visual Studio 的 C++ 桌面开发工具和 Windows SDK')
  const setup=join(vs,'VC','Auxiliary','Build','vcvars64.bat')
  // 文件属性和发布标签共用项目版本号。Windows 的数值版本还需要第四段修订号。
  const {version}=pkg
  if(!/^\d+\.\d+\.\d+([+-][\w.-]+)?$/.test(version))throw new Error('无效的项目版本号')
  const numeric=version.split(/[+-]/)[0].replaceAll('.',',')+',0'
  await writeFile(join(temp,'site.rc'),`#pragma code_page(65001)
1 ICON "../../desktop/star.ico"
101 RCDATA "site.zip"
1 VERSIONINFO
FILEVERSION ${numeric}
PRODUCTVERSION ${numeric}
FILEOS 0x40004
FILETYPE 1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "080404B0"
    BEGIN
      VALUE "FileDescription", "${pkg.build.productName} 分享版"
      VALUE "FileVersion", "${version}"
      VALUE "ProductName", "${pkg.build.productName}"
      VALUE "ProductVersion", "${version}"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x0804, 1200
  END
END
`)
  execFileSync(process.env.ComSpec,['/d','/c',
    'call "%STARFALL_SETUP%" && rc /nologo site.rc && '+
    'cl /nologo /utf-8 /std:c++17 /EHsc /O1 /MT /W4 /Fe:share.exe ../../desktop/Launcher.cpp site.res '+
    'user32.lib ole32.lib shell32.lib shlwapi.lib /link /SUBSYSTEM:WINDOWS /OPT:REF /OPT:ICF'
  ],{...opts,cwd:temp,env:{...process.env,STARFALL_SETUP:setup},windowsVerbatimArguments:true})
  const exe=await readFile(join(temp,'share.exe'))
  if(!exe.includes(await readFile(zip)))throw new Error('未找到完整的内嵌网页包')
  await copyFile(join(temp,'share.exe'),target)
  await copyFile(zip,archive)
  console.log(target+' · '+(exe.length/1e6).toFixed(2)+' MB')
  console.log(archive+' · '+((await readFile(archive)).length/1e6).toFixed(2)+' MB')
}finally{
  await rm(temp,{recursive:true,force:true,maxRetries:3})
}
