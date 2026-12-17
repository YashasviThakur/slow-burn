import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

export function binary(name) {
  const windows = {
    git: ['C:/Program Files/Git/cmd/git.exe'],
    gh: ['C:/Program Files/GitHub CLI/gh.exe',
      join(homedir(),'AppData/Local/Microsoft/WinGet/Packages/GitHub.cli_Microsoft.Winget.Source_8wekyb3d8bbwe/bin/gh.exe')],
    tirion: ['D:/SlowBurnTools/tirion/tirion.exe']
  };
  if (!Object.hasOwn(windows,name)) throw Error('Unknown executable');
  const paths = process.platform === 'win32' ? windows[name] :
    ['/usr/bin/', '/usr/local/bin/', '/opt/homebrew/bin/'].map(dir=>dir+name);
  const found = paths.find(p=>existsSync(p));
  if (!found) throw Error('Missing supported installation of '+name);
  return found;
}
