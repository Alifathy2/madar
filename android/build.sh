#!/bin/bash
set -e
cd "$(dirname "$0")"
SDK=/usr/lib/android-sdk
BT=$SDK/build-tools/35.0.0
AJ=$SDK/platforms/android-35/android.jar
OUT_NAME=${1:-madar-erp-1.0.0.apk}
rm -rf build && mkdir -p build/compiled build/gen build/classes build/dex
cp ../erp.html assets/index.html
"$BT/aapt2" compile --dir res -o build/compiled/res.zip
"$BT/aapt2" link -o build/base.apk -I "$AJ" --manifest AndroidManifest.xml -A assets --java build/gen build/compiled/res.zip
find java build/gen -name '*.java' > build/sources.txt
javac -nowarn -source 1.8 -target 1.8 -bootclasspath "$AJ" -classpath "$AJ" -d build/classes @build/sources.txt
"$BT/d8" --lib "$AJ" --min-api 23 --output build/dex $(find build/classes -name '*.class')
( cd build/dex && zip -q ../base.apk classes.dex )
"$BT/zipalign" -p -f 4 build/base.apk build/aligned.apk
if [ ! -f debug.keystore ]; then
  keytool -genkeypair -keystore debug.keystore -alias androiddebugkey -storepass android -keypass android \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks debug.keystore --ks-pass pass:android --key-pass pass:android --out "$OUT_NAME" build/aligned.apk
"$BT/apksigner" verify "$OUT_NAME"
echo "APK_OK $(du -h "$OUT_NAME" | cut -f1) $OUT_NAME"
