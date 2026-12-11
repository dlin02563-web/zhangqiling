// 构建前品牌标识检查：拦住改名漏扫的那一类残留（产物名、appId、旧仓库），
// 在打包开始前就报错，而不是等发布校验环节才爆。
// 内部兼容标识不在检查范围：NCURATOR_* 环境变量、ncurator 协议、数据目录、
// 临时目录前缀、COS 桶名等动了会丢老数据或断现有通道，刻意保留。
// 签名证书名 "Ncurator Update Signing" 必须与实际证书一致，同样保留。
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()

const FORBIDDEN = [
  { pattern: /com\.yoan\.ncurator/, label: '旧 appId com.yoan.ncurator（应为 com.zhangqiling.app）' },
  {
    pattern: /Ncurator-(mac|macos|windows)/,
    label: '旧产物名 Ncurator-*（应为 zhangqiling-*）'
  },
  { pattern: /Yoan98\/Ncurator/, label: '旧仓库 Yoan98/Ncurator（应为 dlin02563-web/zhangqiling）' }
]

// 只扫会影响构建、发布与用户可见文案的位置；测试里的负例夹具、
// 历史文档与上游署名不在此列。
const SCAN_PREFIXES = ['src/', 'scripts/', '.github/']
const SCAN_FILES = ['package.json', 'doc/brand.md']
const SELF = 'scripts/build/validate-brand.mjs'

function listFiles() {
  try {
    return execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
      .split('\n')
      .filter(Boolean)
  } catch {
    // 云构建 prepare 在无 .git 的临时目录里跑，退回文件系统遍历
    const out = []
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else out.push(path.relative(ROOT, full).split(path.sep).join('/'))
      }
    }
    walk(ROOT)
    return out
  }
}

const tracked = listFiles()
  .filter(
    (file) =>
      file !== SELF &&
      (SCAN_FILES.includes(file) || SCAN_PREFIXES.some((prefix) => file.startsWith(prefix)))
  )

const violations = []
for (const file of tracked) {
  const absolute = path.join(ROOT, file)
  if (!fs.existsSync(absolute)) continue
  const lines = fs.readFileSync(absolute, 'utf8').split('\n')
  lines.forEach((line, index) => {
    for (const { pattern, label } of FORBIDDEN) {
      if (pattern.test(line)) {
        violations.push(`${file}:${index + 1} ${label}\n    ${line.trim()}`)
      }
    }
  })
}

if (violations.length > 0) {
  console.error(`品牌标识检查未通过，发现 ${violations.length} 处旧标识残留：\n`)
  console.error(violations.join('\n'))
  process.exit(1)
}

console.log(`品牌标识检查通过（扫描 ${tracked.length} 个文件，无旧产物名/appId/旧仓库残留）`)
