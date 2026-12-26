// The browser that photographs a drawing: any Chrome-like one this computer has.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'

const mac = ['Google Chrome', 'Chromium', 'Microsoft Edge', 'Brave Browser'].flatMap(n => [`/Applications/${n}.app/Contents/MacOS/${n}`, path.join(os.homedir(), `Applications/${n}.app/Contents/MacOS/${n}`)])
const linux = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser'].flatMap(n => [`/usr/bin/${n}`, `/usr/local/bin/${n}`, `/snap/bin/${n}`])

export function findChrome() {
  const found = [process.env.CONGA_CHROME, ...(process.platform === 'darwin' ? mac : linux)].find(p => p && fs.existsSync(p))
  if (!found) throw new Error('Claude Conga needs Google Chrome to turn a drawing into a picture. Install it, then try again.')
  return found
}
