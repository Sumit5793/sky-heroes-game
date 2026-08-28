# Mistro — Android app (Trusted Web Activity)

`https://www.mymistro.com` ko ek asli Android app ki tarah chalata hai:
Chrome ka engine andar, par URL bar aur toolbar bilkul nahi. Website update
karte hi app bhi update ho jata hai — Play Store par dobara bhejne ki
zaroorat nahi.

## Build

```bash
export JAVA_HOME=~/.local/android-dev/jdk-17.0.19+10/Contents/Home
export ANDROID_HOME=~/.local/android-dev/sdk
GRADLE=~/.gradle/wrapper/dists/gradle-8.2.1-all/*/gradle-8.2.1/bin/gradle

$GRADLE :app:bundleRelease    # Play upload ke liye .aab
$GRADLE :app:assembleRelease  # phone par test ke liye .apk
```

## Signing

Key repo me NAHI hai. Wo `~/.mistro-android/` me hai:
- `mistro-release.keystore`
- `keystore.properties`

Ye file na mile to Gradle release build **fail** karega — chupchap debug key
se sign nahi karega. Key ka backup Drive par rakhna zaroori hai.

## Digital Asset Links

URL bar tabhi chhupta hai jab
`https://www.mymistro.com/.well-known/assetlinks.json` me is app ki signing
key ka SHA-256 ho. Wo file `mistro-platform/public/.well-known/` me hai.

Upload key SHA-256:
`BE:32:F2:F4:C5:6A:56:92:42:4C:F7:39:89:DF:74:AB:D9:F2:62:54:7F:9C:BA:93:F0:0D:A5:E2:7B:6B:63:62`

⚠️ Play App Signing Google ki apni key se dobara sign karta hai. Pehle upload
ke baad Play Console → Setup → App integrity se **app signing key ka SHA-256**
lekar usi assetlinks.json me jodna zaroori hai, warna app me URL bar dikhega.

## Version badhana

`app/build.gradle` me `versionCode` (har upload par +1) aur `versionName`.
