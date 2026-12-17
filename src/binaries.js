import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join,isAbsolute,delimiter} from 'node:path';

// Executables are resolved to absolute paths so a stray file in the working directory
// is never run. Order: an explicit override (SLOW_BURN_GIT, SLOW_BURN_GH,
// SLOW_BURN_TIRION), then the usual install locations, then a search of PATH.
const windows = {
  git: ['C:/Program Files/Git/cmd/git.exe'],
  gh: ['C:/Program Files/GitHub CLI/gh.exe',
    join(homedir(),'AppData/Local/Microsoft/WinGet/Packages/GitHub.cli_Microsoft.Winget.Source_8wekyb3d8bbwe/bin/gh.exe')],
  // No machine-specific fallback: set SLOW_BURN_TIRION to the absolute path of
  // tirion.exe if it is not installed in the usual location or on PATH.
  tirion: [join(homedir(),'AppData/Local/Programs/tirion/tirion.exe')]
};

export function binary(name, env=process.env, platform=process.platform, locations=null) {
  if (!Object.hasOwn(windows,name)) throw Error('Unknown executable');
  const override = env['SLOW_BURN_'+name.toUpperCase()];
  if (override) {
    if (!isAbsolute(override) || !existsSync(override)) throw Error('SLOW_BURN_'+name.toUpperCase()+' must be an absolute path to an existing file');
    return override;
  }
  const file = platform === 'win32' ? name+'.exe' : name;
  const known = locations ?? (platform === 'win32' ? windows[name] :
    ['/usr/bin/', '/usr/local/bin/', '/opt/homebrew/bin/', join(homedir(),'.local/bin/')].map(dir=>dir+name));
  const onPath = (env.PATH ?? env.Path ?? '').split(delimiter).filter(dir=>isAbsolute(dir)).map(dir=>join(dir,file));
  const found = [...known,...onPath].find(p=>existsSync(p));
  if (!found) throw Error('Missing supported installation of '+name+' (install it or set SLOW_BURN_'+name.toUpperCase()+')');
  return found;
}
