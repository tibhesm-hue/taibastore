P=com.istithkar.app; D=/data/data/$P
r(){ echo "RES api=$1 $2"; }
adb root; sleep 4; adb wait-for-device
st(){ adb shell dumpsys package $P | grep -E 'versionCode|userId=|firstInstallTime|signatures=' | head -5 | tr -s ' \n' ' '; echo; }
run(){ adb logcat -c; adb shell am start -W -n $P/.MainActivity | grep -E 'Status|Error|LaunchState' | tr '\n' ' '; sleep ${1:-20}; echo "alive=$(adb shell pidof $P) crash=$(adb logcat -d | grep -c 'FATAL EXCEPTION') top=$(adb shell dumpsys activity activities | grep -E 'ResumedActivity' | head -1 | tr -s ' ')"; adb logcat -d | grep -E 'FATAL|Fatal signal|AndroidRuntime|Process com.istithkar|am_kill|am_proc_died|Force stopping com.isti' | head -14 >&2; }
echo "--- old->store direct"; adb install --no-incremental out/old.apk; run 25; st
adb shell "echo keepme > $D/files/marker; U=\$(stat -c %u $D); chown \$U:\$U $D/files/marker"
adb shell am force-stop $P; A=$(adb shell "find $D/app_webview -type f 2>/dev/null | wc -l"); echo "webview files $A"
adb shell "find $D -name '*.log' -path '*leveldb*' -exec md5sum {} +" | sort > a.txt
X=$(adb install --no-incremental -r out/store.apk 2>&1 | grep -E 'Success|Failure|failed' | head -1 | cut -c1-200); r $1 "old->store: $X"
X=$(adb install --no-incremental -r out/mid.apk 2>&1 | grep -E 'Success|Failure|failed' | head -1 | cut -c1-200); r $1 "old->mid: $X"
adb shell "find $D -name '*.log' -path '*leveldb*' -exec md5sum {} +" | sort > b.txt; cmp a.txt b.txt && r $1 "storage same after mid ($(wc -l < a.txt) files)"
r $1 "marker after mid: $(adb shell cat $D/files/marker)"; r $1 "mid run: $(run)"; st; adb shell am force-stop $P
adb shell "find $D -name '*.log' -path '*leveldb*' -exec md5sum {} +" | sort > a.txt
X=$(adb install --no-incremental -r out/store.apk 2>&1 | grep -E 'Success|Failure|failed' | head -1 | cut -c1-200); r $1 "mid->store: $X"
adb shell "find $D -name '*.log' -path '*leveldb*' -exec md5sum {} +" | sort > b.txt; cmp a.txt b.txt && r $1 "storage same after store ($(wc -l < a.txt) files)"
r $1 "marker after store: $(adb shell cat $D/files/marker)"; r $1 "store run: $(run)"; r $1 "$(st)"
exit 0
