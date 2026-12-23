#!/bin/bash
# Builds the signed APK. Needs JDK 17 or newer, and:
#   ANDROID_JAR   platform 36 android.jar
#   BUILD_TOOLS   Android build-tools folder (36 or newer)
#   KEY_DIR       folder with blackwatch.jks and key.properties
set -euo pipefail
cd "$(dirname "$0")"; rm -rf out; mkdir -p out/classes out/gen
prop(){ grep "^$1=" "$KEY_DIR/key.properties" | cut -d= -f2-; }
"$BUILD_TOOLS/aapt2" compile --dir res -o out/res.zip
"$BUILD_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest AndroidManifest.xml -A assets -o out/base.apk out/res.zip
javac -nowarn -source 17 -target 17 -classpath "$ANDROID_JAR" -d out/classes src/app/blackwatch/game/*.java
"$BUILD_TOOLS/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output out $(find out/classes -name '*.class')
(cd out && zip -q base.apk classes.dex)
"$BUILD_TOOLS/zipalign" -f -p 4 out/base.apk out/aligned.apk
KEY_PASS="$(prop storePassword)" "$BUILD_TOOLS/apksigner" sign --ks "$KEY_DIR/blackwatch.jks" --ks-key-alias "$(prop keyAlias)" --ks-pass env:KEY_PASS --out out/OperationBlackwatch.apk out/aligned.apk
"$BUILD_TOOLS/apksigner" verify --verbose out/OperationBlackwatch.apk | head -5
