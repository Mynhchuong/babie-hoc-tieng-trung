import Foundation
import Speech
import AVFoundation

let args = CommandLine.arguments
if args.count >= 2 && args[1] == "--locales" {
    let ls = await SpeechTranscriber.supportedLocales.map { $0.identifier }.sorted()
    print(ls.filter { $0.hasPrefix("zh") || $0.hasPrefix("yue") })
    let inst = await SpeechTranscriber.installedLocales.map { $0.identifier }.sorted()
    print("đã cài:", inst.filter { $0.hasPrefix("zh") })
    exit(0)
}
let path = args[1]
let loc = Locale(identifier: args.count > 2 ? args[2] : "zh-TW")
let transcriber = SpeechTranscriber(locale: loc, transcriptionOptions: [], reportingOptions: [], attributeOptions: [.audioTimeRange])
if let req = try await AssetInventory.assetInstallationRequest(supporting: [transcriber]) {
    FileHandle.standardError.write("Đang tải mô hình nhận dạng của Apple…\n".data(using: .utf8)!)
    try await req.downloadAndInstall()
}
let analyzer = SpeechAnalyzer(modules: [transcriber])
let file = try AVAudioFile(forReading: URL(fileURLWithPath: path))
let collector = Task { () -> [String] in
    var out: [String] = []
    for try await r in transcriber.results { if r.isFinal { out.append(String(r.text.characters)) } }
    return out
}
if let last = try await analyzer.analyzeSequence(from: file) { try await analyzer.finalizeAndFinish(through: last) } else { await analyzer.cancelAndFinishNow() }
let lines = try await collector.value
print(lines.joined(separator: "\n"))
