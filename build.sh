#!/usr/bin/env bash
# 重新拼装单文件 index.html：head2 + 数据脚本 + tail2
set -e
cd "$(dirname "$0")"
{ cat src/head2.html; echo '<script>'; cat src/data1.js src/data2.js src/data3.js src/time.js src/types.js src/meta.js src/actors.js src/reader.js; echo '</script>'; cat src/tail2.html; } > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
