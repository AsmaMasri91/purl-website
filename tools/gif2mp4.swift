import AVFoundation
import ImageIO
import UniformTypeIdentifiers

// usage: gif2mp4 input.gif output.mp4 poster.jpg maxWidth bitrate
let a = CommandLine.arguments
let input = URL(fileURLWithPath: a[1]), output = URL(fileURLWithPath: a[2]), poster = URL(fileURLWithPath: a[3])
let maxWidth = Int(a[4])!, bitrate = Int(a[5])!

guard let src = CGImageSourceCreateWithURL(input as CFURL, nil),
      let first = CGImageSourceCreateImageAtIndex(src, 0, nil) else { fatalError("cannot read gif") }
let count = CGImageSourceGetCount(src)
let scale = min(1.0, Double(maxWidth) / Double(first.width))
let w = Int(Double(first.width) * scale) / 2 * 2, h = Int(Double(first.height) * scale) / 2 * 2

let dest = CGImageDestinationCreateWithURL(poster as CFURL, UTType.jpeg.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(dest, first, [kCGImageDestinationLossyCompressionQuality: 0.7] as CFDictionary)
CGImageDestinationFinalize(dest)

try? FileManager.default.removeItem(at: output)
let writer = try! AVAssetWriter(outputURL: output, fileType: .mp4)
writer.shouldOptimizeForNetworkUse = true
let video = AVAssetWriterInput(mediaType: .video, outputSettings: [
  AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: w, AVVideoHeightKey: h,
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: bitrate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoMaxKeyFrameIntervalKey: 60]
])
video.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: video, sourcePixelBufferAttributes: [
  kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
  kCVPixelBufferWidthKey as String: w, kCVPixelBufferHeightKey as String: h])
writer.add(video)
guard writer.startWriting() else { fatalError("\(String(describing: writer.error))") }
writer.startSession(atSourceTime: .zero)

var ms: Int64 = 0
for i in 0..<count {
  autoreleasepool {
    let img = CGImageSourceCreateImageAtIndex(src, i, nil)!
    let props = CGImageSourceCopyPropertiesAtIndex(src, i, nil) as? [CFString: Any]
    let gif = props?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
    var delay = (gif?[kCGImagePropertyGIFUnclampedDelayTime] as? Double) ?? 0
    if delay < 0.011 { delay = (gif?[kCGImagePropertyGIFDelayTime] as? Double) ?? 0.1 }
    while !video.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.005) }
    var pb: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &pb)
    let buf = pb!
    CVPixelBufferLockBaseAddress(buf, [])
    let ctx = CGContext(data: CVPixelBufferGetBaseAddress(buf), width: w, height: h, bitsPerComponent: 8,
      bytesPerRow: CVPixelBufferGetBytesPerRow(buf), space: CGColorSpace(name: CGColorSpace.sRGB)!,
      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
    ctx.interpolationQuality = .high
    ctx.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
    CVPixelBufferUnlockBaseAddress(buf, [])
    if !adaptor.append(buf, withPresentationTime: CMTime(value: ms, timescale: 1000)) { fatalError("\(String(describing: writer.error))") }
    ms += Int64((delay * 1000).rounded())
  }
}
video.markAsFinished()
writer.endSession(atSourceTime: CMTime(value: ms, timescale: 1000))
let done = DispatchSemaphore(value: 0)
writer.finishWriting { done.signal() }
done.wait()
guard writer.status == .completed else { fatalError("\(String(describing: writer.error))") }
print(output.lastPathComponent, "\(w)x\(h)", "frames \(count)", String(format: "%.1fs", Double(ms) / 1000))
