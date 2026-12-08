import * as fs from 'node:fs';
import * as path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';
async function main() {
  const pluginRoot=path.resolve(import.meta.dirname,'..');
  const root=path.resolve(pluginRoot,'../..');
  const desktop=path.join(root,'apps/desktop');
  const fixtureRoot=path.join(root,'tmp/mnemon-fixtures');
  fs.mkdirSync(fixtureRoot,{recursive:true});
  const delivery=fs.realpathSync(fixtureRoot);
  const cleanPreview=path.join(delivery,'preview-without-zx-mnemon');
  const base=fs.existsSync(path.join(cleanPreview,'resources/app/dsh/package.json'))
    ? cleanPreview : path.join(desktop,'.desktop-build/targets/win-x64/unsigned-artifacts/win-unpacked');
  const destination=path.join(delivery,'zx-mnemon-lite');
  const replacing=fs.existsSync(destination);
  if(replacing&&(!process.argv.includes('--replace')||!fs.existsSync(path.join(destination,'Start-ZX-Mnemon-Preview.cmd'))))
    throw Error('A local Mnemon preview already exists at '+destination);
  const stage=fs.mkdtempSync(path.join(delivery,'.mnemon-preview-'));
  try{
    const copy=spawnSync('robocopy.exe',[base,stage,'/E','/XJ','/XF','app.asar','Start-Preview.cmd','/XD','app.asar.unpacked','/NFL','/NDL','/NJH','/NJS','/NC','/NS','/R:0','/W:0'],{windowsHide:true});
    if(copy.status===null||copy.status>=8)throw Error('Could not copy the existing pilot binaries');
    const app=path.join(stage,'resources/app');
    const archive=path.join(base,'resources/app.asar');
    if(fs.existsSync(archive)){
      const builder=createRequire(path.join(desktop,'node_modules/electron-builder/package.json'));
      const builderLib=createRequire(builder.resolve('app-builder-lib/package.json'));
      builderLib('@electron/asar').extractAll(archive,app);
    }
    const identity=JSON.parse(fs.readFileSync(path.join(app,'package.json'),'utf8'));
    if (identity.dshDesktopPilot!==true||identity.dshDesktopReleasePreviewData!==true)throw Error('The binary is not the managed Desktop pilot');
    identity.name='dce-harness-zx-mnemon';
    fs.writeFileSync(path.join(app,'package.json'),JSON.stringify(identity,null,2)+'\n');
    const runtime=path.join(app,'dsh');
    const manifestPath=path.join(runtime,'package.json');
    const manifest=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
    const descriptor=JSON.parse(fs.readFileSync(path.join(runtime,'desktop-runtime.json'),'utf8'));
    const archiveDir=path.join(pluginRoot,'release');
    const archives=fs.readdirSync(archiveDir).filter(name=>name.endsWith('.tgz')).map(name=>path.join(archiveDir,name));
    for(const archive of archives){
      const packageData=JSON.parse(execFileSync('tar.exe',['-xOzf',archive,'package/package.json'],{windowsHide:true}));
      if(!/^dsh-mnemon(?:-[a-z0-9-]+)?$/.test(packageData.name))throw Error('Unexpected plugin package '+packageData.name);
      const destinationDir=path.join(runtime,'node_modules',packageData.name);
      if(fs.existsSync(destinationDir)){
        const installed=JSON.parse(fs.readFileSync(path.join(destinationDir,'package.json'),'utf8'));
        if(installed.name!==packageData.name||installed.version!==packageData.version)
          throw Error('Build the desktop with '+packageData.name+'@'+packageData.version+' before opening its local preview');
      }else{
        fs.mkdirSync(destinationDir);
        execFileSync('tar.exe',['-xzf',archive,'--strip-components','1','-C',destinationDir],{windowsHide:true});
      }
    }
    manifest.dsh.profile.bundles=[...new Set([...manifest.dsh.profile.bundles,'dsh-mnemon'])];
    fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
    const tooling=await import(pathToFileURL(path.join(desktop,'src/runtime-tree.ts')).href);
    const final=await tooling.writeDesktopRuntimeAsync(runtime,descriptor.release,descriptor.sharedPackages.map(entry=>entry.name),{platform:'win32',arch:'x64'});
    fs.writeFileSync(path.join(stage,'Start-ZX-Mnemon-Preview.cmd'),'@echo off\r\nsetlocal\r\nset "DSH_DESKTOP_RELEASE_PREVIEW=1"\r\nstart "" "%~dp0DCE SUPER HARNESS.exe"\r\n');
    if(replacing){
      const previous=path.join(delivery,'.previous-zx-mnemon-lite-'+process.pid);
      fs.renameSync(destination,previous);
      try{fs.renameSync(stage,destination);}catch(error){fs.renameSync(previous,destination);throw error;}
      if(path.dirname(previous)===delivery)fs.rmSync(previous,{recursive:true,force:true});
    }else{
      fs.renameSync(stage,destination);
    }
    console.log(JSON.stringify({preview:destination,product:identity.productName,bundles:manifest.dsh.profile.bundles,recordedFiles:final.files.length}));
  }finally{
    if(path.dirname(stage)===delivery&&path.basename(stage).startsWith('.mnemon-preview-')&&fs.existsSync(stage))fs.rmSync(stage,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
