#!/bin/sh
# Chép file nghe (mp3) thành chữ bằng bộ nhận dạng giọng nói có sẵn của macOS 26+ (SpeechTranscriber, chạy trên máy, không gửi đi đâu).
# Dùng để suy ra đáp án bài nghe của sách bài tập (sách không có đáp án). Chữ Hán chép khá chính xác; tiếng Anh hướng dẫn thì méo (bỏ qua); số có thể sai.
# Chạy:  sh cong_cu/chep_audio.sh "<thư mục có các file .mp3>" "<thư mục lưu .txt>"      (lần đầu macOS tự tải mô hình zh_TW của Apple)
set -e
cd "$(dirname "$0")"
[ -x /tmp/chep_audio ] || swiftc -O -o /tmp/chep_audio chep_audio.swift
mkdir -p "$2"
for f in "$1"/*.mp3; do b=$(basename "$f" .mp3); [ -s "$2/$b.txt" ] || /tmp/chep_audio "$f" zh_TW > "$2/$b.txt" 2>/dev/null; done
echo "Xong -> $2"
