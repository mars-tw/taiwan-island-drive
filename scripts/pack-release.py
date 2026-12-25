"""打包收尾：iOS 來源包、簽好的 AAB 核對、廣告／內購／追蹤與秘密掃描。只在本機跑，不上傳。

先跑：npm run native:sync，再用 gradlew bundleRelease 做 AAB（簽章只從 ISLAND_UPLOAD_* 環境變數讀）。
用法：python scripts/pack-release.py <交付資料夾> <AAB> <bundletool.jar> [上一版 iOS 來源包]
檢查沒過就不留檔案。結果寫在 <交付資料夾>/iOS/來源檢查.json 和 <交付資料夾>/Android/建置驗證.json。
"""
import hashlib, json, os, re, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sha = lambda data: hashlib.sha256(data).hexdigest()
FILES = ['capacitor.config.json', 'package.json', 'package-lock.json', 'LICENSE', 'CREDITS.md', 'output/native/bundle-manifest.json', 'scripts/verify-native-package.mjs', 'scripts/apple-sign-export.sh', 'ios/.gitignore', 'ios/debug.xcconfig']
SKIP = re.compile(r'(^|/)(public|build|DerivedData|xcuserdata|Pods|output)(/|$)')
# 這個遊戲沒有廣告、沒有內購、沒有追蹤。任何一個字出現都要停下來看。
FORBIDDEN = re.compile(rb'admob|googleads|google-analytics|googletagmanager|gtag\(|firebase|doubleclick|adsbygoogle|applovin|unityads|ironsource|appsflyer|adjust\.com|facebook\.com/tr|mixpanel|amplitude\.com|sentry\.io|SKPaymentQueue|SKAdNetwork|StoreKit|com\.android\.vending\.BILLING|com/android/billingclient|ATTrackingManager|NSUserTrackingUsageDescription|AD_ID', re.I)
SECRET = re.compile(rb'-----BEGIN [A-Z ]*PRIVATE KEY-----|AIza[0-9A-Za-z_-]{35}|sk-ant-[\w-]{20,}|ghp_[0-9A-Za-z]{30,}|AKIA[0-9A-Z]{16}|C:\\\\Users\\\\|C:/Users/', re.I)


def scan(name, data, found):
    # 公開文件只提素材來源和授權，不提用什麼工具做圖，也不寫成人工繪製。
    if name.endswith(('.md', '.html', '.txt', '.webmanifest')) and re.search(r'\bmuse\b|手繪|人工繪|hand[- ]?(drawn|painted)', data.decode('utf8', 'replace'), re.I): found.append(f'{name}：不該出現的製圖說法')
    for label, rule in (('廣告、內購或追蹤', FORBIDDEN), ('秘密或本機路徑', SECRET)):
        hit = rule.search(data)
        if hit: found.append(f'{name}：{label} {hit.group(0)[:40]!r}')


def web_files():
    base = ROOT / 'dist-native'
    return {p.relative_to(base).as_posix(): p.read_bytes() for p in sorted(base.rglob('*')) if p.is_file()}


def pack_ios(out, web, version, build, previous):
    project = (ROOT / 'ios/App/App.xcodeproj/project.pbxproj').read_text('utf8')
    assert project.count(f'MARKETING_VERSION = {version};') == 2 and project.count(f'CURRENT_PROJECT_VERSION = {build};') == 2, 'iOS 版本不對'
    synced = {p.relative_to(ROOT / 'ios/App/App/public').as_posix(): p.read_bytes() for p in (ROOT / 'ios/App/App/public').rglob('*') if p.is_file()}
    assert {k: v for k, v in synced.items() if not k.startswith('cordova')} == web, 'iOS 專案裡的網頁檔跟打包的不一樣，要重新 cap sync'
    names = list(FILES)
    for base in ('ios/App', 'ios/capacitor-cordova-ios-plugins'):
        names += [p.relative_to(ROOT).as_posix() for p in sorted((ROOT / base).rglob('*')) if p.is_file() and not SKIP.search(p.relative_to(ROOT).as_posix())]
    entries = {n: (ROOT / n).read_bytes() for n in dict.fromkeys(names)}
    entries.update({'dist-native/' + k: v for k, v in web.items()})
    found = []
    for name, data in entries.items():
        if not name.startswith('scripts/'): scan(name, data, found)
    assert not found, found
    target = out / f'IslandTransport-{version}-{build}-source.zip'
    with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
        for name in sorted(entries):
            info = zipfile.ZipInfo(name, (2026, 12, 24, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED
            info.external_attr = (0o755 if name.endswith('.sh') else 0o644) << 16
            z.writestr(info, entries[name])
    changed = None
    if previous:
        with zipfile.ZipFile(previous) as z:
            old = {n[len('dist-native/'):]: sha(z.read(n)) for n in z.namelist() if n.startswith('dist-native/') and not n.endswith('/')}
        changed = {'多了': len(set(web) - set(old)), '少了': len(set(old) - set(web)), '內容不同': sum(1 for k in web if k in old and sha(web[k]) != old[k])}
    plugins = re.findall(r'\.package\(name: "(\w+)"', (ROOT / 'ios/App/CapApp-SPM/Package.swift').read_text('utf8'))
    data = target.read_bytes()
    with zipfile.ZipFile(target) as z: assert z.testzip() is None
    return {'bundleId': 'tw.mars.islandtransport', 'version': version, 'build': build, 'gameFiles': len(web), 'gameBytes': sum(map(len, web.values())), 'plugins': plugins, 'comparedWithPrevious': changed,
            'adsPurchasesTracking': '全部檔案掃過，沒有', 'secrets': '沒有', 'compiled': False, 'signed': False, 'uploaded': False,
            'zip': {'file': target.name, 'entries': len(entries), 'bytes': len(data), 'sha256': sha(data)}}


def check_aab(aab, bundletool, web, version, build):
    java = Path(os.environ['JAVA_HOME']) / 'bin'
    run = lambda *cmd: subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding='utf8', errors='replace')
    dump = run(java / 'java.exe', '-jar', bundletool, 'dump', 'manifest', '--bundle', aab); assert dump.returncode == 0, dump.stderr
    manifest = dump.stdout
    value = lambda key: re.search(key + r'="([^"]*)"', manifest).group(1)
    assert value('package') == 'tw.mars.islandtransport' and value('android:versionCode') == str(build) and value('android:versionName') == version, '安裝包版本不對'
    assert 'android:debuggable="true"' not in manifest and value('android:allowBackup') == 'false'
    permissions = re.findall(r'uses-permission[^>]*android:name="([^"]+)"', manifest)
    assert not [p for p in permissions if not p.startswith('tw.mars.islandtransport.')], permissions
    assert run(java / 'java.exe', '-jar', bundletool, 'validate', '--bundle', aab).returncode == 0
    verify = run(java / 'jarsigner.exe', '-verify', '-verbose', '-certs', aab); assert 'jar verified.' in verify.stdout, verify.stdout[-400:]
    certificate = run(java / 'keytool.exe', '-printcert', '-jarfile', aab).stdout
    expected = run(java / 'keytool.exe', '-printcert', '-file', ROOT / 'store/review/android-upload-cert.pem').stdout
    finger = lambda text: re.search(r'SHA256:\s*([0-9A-F:]+)', text).group(1)
    assert finger(certificate) == finger(expected), '簽章不是這個遊戲的上傳憑證'
    found, inside = [], {}
    with zipfile.ZipFile(aab) as z:
        assert z.testzip() is None
        for name in z.namelist():
            data = z.read(name); prefix = 'base/assets/public/'
            if name.startswith(prefix): inside[name[len(prefix):]] = data
            if not name.startswith('BUNDLE-METADATA/'): scan(name, data, found)
    assert not found, found
    assert {k: v for k, v in inside.items() if not k.startswith('cordova')} == web, '安裝包裡的遊戲檔跟 iOS 來源包不一樣'
    data = Path(aab).read_bytes()
    return {'package': 'tw.mars.islandtransport', 'title': '島嶼交通學院', 'version': version, 'build': build, 'gameFiles': len(web), 'sameFilesAsIOS': True, 'minSdk': int(value('android:minSdkVersion')), 'targetSdk': int(value('android:targetSdkVersion')),
            'permissions': permissions, 'ads': False, 'inAppPurchases': False, 'tracking': False, 'signed': True, 'certificateSha256': finger(certificate), 'aab': {'file': Path(aab).name, 'bytes': len(data), 'sha256': sha(data)}, 'deviceTested': False, 'uploaded': False}


def main():
    out, aab, bundletool = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
    version = json.loads((ROOT / 'package.json').read_text('utf8'))['version']
    build = int(re.search(r'versionCode (\d+)', (ROOT / 'android/app/build.gradle').read_text('utf8')).group(1))
    commit = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    dirty = subprocess.run(['git', 'status', '--porcelain', '--', 'src', 'public', 'ios', 'android', 'car', 'train', 'flight', 'index.html', 'package.json'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    assert not dirty, '還有沒提交的修改：\n' + dirty
    web = web_files()
    for part in ('iOS', 'Android'): (out / part).mkdir(parents=True, exist_ok=True)
    android = check_aab(aab, bundletool, web, version, build)
    ios = pack_ios(out / 'iOS', web, version, build, sys.argv[4] if len(sys.argv) > 4 else None)
    ios['source'] = android['source'] = commit
    write = lambda path, value: path.write_text(json.dumps(value, ensure_ascii=False, indent=1) + '\n', 'utf8', newline='\n')
    write(out / 'iOS/來源檢查.json', ios); write(out / 'Android/建置驗證.json', android)
    print(json.dumps({'ios': ios['zip'], 'aab': android['aab'], 'permissions': android['permissions'], 'changed': ios['comparedWithPrevious']}, ensure_ascii=False, indent=1))


if __name__ == '__main__': main()
