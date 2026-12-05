// Render every page of a PDF to a JPEG, using macOS's built-in PDFKit (no
// installs). Used by scripts/convert.mjs.
//
//   swift pdf-to-slides.swift <in.pdf> <out-dir> [width=1920] [quality=0.85]
//
// Writes <out-dir>/1.jpg, 2.jpg, ... and prints one JSON line:
//   {"pages": N, "width": W, "height": H}

import AppKit
import PDFKit

let args = CommandLine.arguments
guard args.count >= 3 else {
  FileHandle.standardError.write("usage: pdf-to-slides <in.pdf> <out-dir> [width] [quality]\n".data(using: .utf8)!)
  exit(2)
}
let input = URL(fileURLWithPath: args[1])
let outDir = URL(fileURLWithPath: args[2], isDirectory: true)
let targetWidth = args.count > 3 ? Double(args[3]) ?? 1920 : 1920
let quality = args.count > 4 ? Double(args[4]) ?? 0.85 : 0.85

guard let doc = PDFDocument(url: input), doc.pageCount > 0 else {
  FileHandle.standardError.write("could not read PDF: \(input.path)\n".data(using: .utf8)!)
  exit(1)
}
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

var outW = 0, outH = 0
for i in 0..<doc.pageCount {
  guard let page = doc.page(at: i) else { continue }
  let box = page.bounds(for: .mediaBox)
  let scale = targetWidth / box.width
  let w = Int((box.width * scale).rounded()), h = Int((box.height * scale).rounded())
  if i == 0 { outW = w; outH = h }

  guard let ctx = CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpace(name: CGColorSpace.sRGB)!,
                            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { exit(1) }
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: w, height: h))
  ctx.interpolationQuality = .high
  ctx.scaleBy(x: scale, y: scale)
  ctx.translateBy(x: -box.origin.x, y: -box.origin.y)
  page.draw(with: .mediaBox, to: ctx)

  guard let img = ctx.makeImage() else { exit(1) }
  let rep = NSBitmapImageRep(cgImage: img)
  guard let data = rep.representation(using: .jpeg, properties: [.compressionFactor: quality]) else { exit(1) }
  try data.write(to: outDir.appendingPathComponent("\(i + 1).jpg"))
}
print("{\"pages\": \(doc.pageCount), \"width\": \(outW), \"height\": \(outH)}")
